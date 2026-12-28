param(
    [switch]$Rebuild,
    [switch]$BuildDocker,
    [switch]$SkipFrontend
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$StateDir = Join-Path $RootDir ".medilink"
$LogsDir = Join-Path $StateDir "logs"
$PidsFile = Join-Path $StateDir "pids.json"

New-Item -ItemType Directory -Force -Path $LogsDir | Out-Null

function Test-TcpPort {
    param([string]$HostName = "127.0.0.1", [int]$Port)
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $iar = $client.BeginConnect($HostName, $Port, $null, $null)
        $ok = $iar.AsyncWaitHandle.WaitOne(800, $false)
        if ($ok -and $client.Connected) {
            $client.EndConnect($iar)
            $client.Close()
            return $true
        }
        $client.Close()
        return $false
    } catch {
        return $false
    }
}

function Get-ListeningPid {
    param([int]$Port)
    $line = netstat -ano | Select-String "LISTENING" | Where-Object { $_ -match "[:\]]$Port\s" } | Select-Object -First 1
    if ($line) {
        $parts = ($line.ToString().Trim() -split "\s+")
        $pidVal = 0
        if ([int]::TryParse($parts[-1], [ref]$pidVal)) {
            return $pidVal
        }
    }
    return $null
}

function Wait-HttpOk {
    param([string]$Url, [int]$TimeoutSeconds = 90)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
            if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 300) {
                return $true
            }
        } catch {
            Start-Sleep -Milliseconds 1200
        }
    }
    return $false
}

function Wait-EurekaService {
    param([string]$ServiceName, [int]$TimeoutSeconds = 60)
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-RestMethod -Uri "http://localhost:8761/eureka/apps" -Headers @{ Accept = "application/json" } -TimeoutSec 3
            $apps = @($resp.applications.application)
            if ($apps | Where-Object { $_.name -eq $ServiceName.ToUpperInvariant() }) {
                return $true
            }
        } catch {
            # attente d'enregistrement
        }
        Start-Sleep -Milliseconds 1500
    }
    return $false
}

Write-Host "=== Demarrage de MediLink ===" -ForegroundColor Cyan

# 1. Verification Docker Desktop
Write-Host "[1/6] Verification de Docker Desktop..." -ForegroundColor Yellow
docker info *> $null
if ($LASTEXITCODE -ne 0) {
    throw "Docker Desktop n'est pas demarre ou inaccessible. Lancez Docker Desktop puis reessayez."
}

# 2. Verification bases locales (PostgreSQL 17 sur 5432, MongoDB 9.0 sur 27017)
Write-Host "[2/6] Verification des bases de donnees locales..." -ForegroundColor Yellow
if (-not (Test-TcpPort -Port 5432)) {
    throw "PostgreSQL local (port 5432) ne repond pas. Demarrez le service Windows postgresql-x64-17."
}
if (-not (Test-TcpPort -Port 27017)) {
    throw "MongoDB local (port 27017) ne repond pas. Demarrez le service Windows MongoDB."
}
Write-Host "  OK PostgreSQL local (:5432) et MongoDB local (:27017) actifs." -ForegroundColor Green

# 3. Demarrage identite-postgres + identite-service via Docker Compose
Write-Host "[3/6] Verification / demarrage d'identite-service (Docker Compose)..." -ForegroundColor Yellow
$identiteAlreadyUp = (docker ps --filter "name=^identite-service$" --filter "status=running" --format "{{.Names}}") -eq "identite-service"
Push-Location $RootDir
try {
    if ($BuildDocker) {
        docker compose up -d --build
    } else {
        docker compose up -d
    }
    if ($LASTEXITCODE -ne 0) {
        throw "Echec de docker compose up -d"
    }
} finally {
    Pop-Location
}
if (-not (Wait-HttpOk -Url "http://localhost:8081/health" -TimeoutSeconds 60)) {
    throw "identite-service (:8081) n'a pas repondu sur /health."
}
Write-Host "  OK identite-service (:8081) sain." -ForegroundColor Green
if (-not (Test-TcpPort -Port 5672)) {
    throw "RabbitMQ AMQP (:5672) ne repond pas."
}
Write-Host "  OK RabbitMQ (:5672 / :15672) actif." -ForegroundColor Green
if (-not (Wait-HttpOk -Url "http://localhost:8086/realms/medilink" -TimeoutSeconds 90)) {
    throw "Keycloak (:8086/realms/medilink) n'a pas repondu."
}
Write-Host "  OK Keycloak (:8086/realms/medilink) sain." -ForegroundColor Green

# Charger ou initialiser le suivi des processus lances par ce script
$tracked = @{
    startedAt = (Get-Date).ToString("o")
    dockerStarted = (-not $identiteAlreadyUp)
    processes = @()
}
if (Test-Path $PidsFile) {
    try {
        $prev = Get-Content $PidsFile -Raw | ConvertFrom-Json
        if ($prev.processes) {
            foreach ($p in $prev.processes) {
                $alive = Get-Process -Id $p.pid -ErrorAction SilentlyContinue
                if ($alive) { $tracked.processes += $p }
            }
        }
    } catch { }
}

function Start-SpringService {
    param(
        [string]$Name,
        [string]$Folder,
        [int]$Port,
        [string]$HealthUrl
    )
    $existingPid = Get-ListeningPid -Port $Port
    if ($existingPid) {
        $procInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $existingPid" -ErrorAction SilentlyContinue
        if ($procInfo -and $procInfo.CommandLine -and ($procInfo.CommandLine -notmatch [regex]::Escape($RootDir))) {
            throw "Le port $Port est occupe par un autre processus ($($procInfo.CommandLine)). Arretez-le avant de demarrer $Name depuis $RootDir."
        }
        Write-Host "  SKIP $Name (:$Port) deja actif (PID $existingPid)." -ForegroundColor DarkCyan
        return
    }

    $svcDir = Join-Path $RootDir "backend\$Folder"
    $jar = Get-ChildItem (Join-Path $svcDir "target") -Filter "*.jar" -ErrorAction SilentlyContinue |
           Where-Object { $_.Name -notmatch "\.original$" } |
           Select-Object -First 1

    if ($Rebuild -or -not $jar) {
        Write-Host "  BUILD $Name..." -ForegroundColor Gray
        Push-Location $svcDir
        try {
            & .\mvnw.cmd -q -DskipTests package
            if ($LASTEXITCODE -ne 0) { throw "Echec du packaging Maven pour $Name." }
        } finally {
            Pop-Location
        }
        $jar = Get-ChildItem (Join-Path $svcDir "target") -Filter "*.jar" |
               Where-Object { $_.Name -notmatch "\.original$" } |
               Select-Object -First 1
    }

    $outLog = Join-Path $LogsDir "$Name.out.log"
    $errLog = Join-Path $LogsDir "$Name.err.log"
    $proc = Start-Process -FilePath "java" `
        -ArgumentList @("-jar", $jar.FullName) `
        -WorkingDirectory $svcDir `
        -RedirectStandardOutput $outLog `
        -RedirectStandardError $errLog `
        -WindowStyle Hidden `
        -PassThru

    $tracked.processes += [pscustomobject]@{
        name = $Name
        port = $Port
        pid  = $proc.Id
        kind = "java"
    }

    if (-not (Wait-HttpOk -Url $HealthUrl -TimeoutSeconds 90)) {
        throw "$Name (:$Port) n'a pas repondu sur $HealthUrl. Consultez $outLog et $errLog."
    }
    Write-Host "  OK $Name (:$Port, PID $($proc.Id)) demarre." -ForegroundColor Green
}

# 4. Eureka Server
Write-Host "[4/6] Demarrage d'Eureka Server (:8761)..." -ForegroundColor Yellow
Start-SpringService -Name "eureka-server" -Folder "eureka-server" -Port 8761 -HealthUrl "http://localhost:8761/actuator/health"

# 5. Microservices metier Spring Boot
Write-Host "[5/6] Demarrage des microservices metier + API Gateway..." -ForegroundColor Yellow
Start-SpringService -Name "rendezvous-service" -Folder "rendezvous-service" -Port 8082 -HealthUrl "http://localhost:8082/actuator/health"
Start-SpringService -Name "facturation-service" -Folder "facturation-service" -Port 8083 -HealthUrl "http://localhost:8083/actuator/health"
Start-SpringService -Name "cabinet-service" -Folder "cabinet-service" -Port 8084 -HealthUrl "http://localhost:8084/actuator/health"
Start-SpringService -Name "dossier-service" -Folder "dossier-service" -Port 8085 -HealthUrl "http://localhost:8085/actuator/health"

Write-Host "  Attente de l'enregistrement des services dans Eureka..." -ForegroundColor Gray
foreach ($appName in @("RENDEZVOUS-SERVICE", "FACTURATION-SERVICE", "CABINET-SERVICE", "DOSSIER-SERVICE")) {
    if (-not (Wait-EurekaService -ServiceName $appName -TimeoutSeconds 60)) {
        Write-Warning "$appName pas encore visible dans Eureka apres 60s."
    } else {
        Write-Host "    + Enregistre dans Eureka : $appName" -ForegroundColor DarkGreen
    }
}

Start-SpringService -Name "gateway" -Folder "gateway" -Port 8080 -HealthUrl "http://localhost:8080/actuator/health"
if (Wait-EurekaService -ServiceName "GATEWAY" -TimeoutSeconds 45) {
    Write-Host "    + Enregistre dans Eureka : GATEWAY" -ForegroundColor DarkGreen
} else {
    Write-Warning "GATEWAY pas encore visible dans Eureka apres 45s."
}

# 6. Frontend Angular
Write-Host "[6/6] Verification / demarrage du Frontend Angular (:4200)..." -ForegroundColor Yellow
if (-not $SkipFrontend) {
    $ngPid = Get-ListeningPid -Port 4200
    if ($ngPid) {
        Write-Host "  SKIP frontend (:4200) deja actif (PID $ngPid)." -ForegroundColor DarkCyan
    } else {
        $feDir = Join-Path $RootDir "frontend"
        $outLog = Join-Path $LogsDir "frontend.out.log"
        $errLog = Join-Path $LogsDir "frontend.err.log"
        $ngProc = Start-Process -FilePath "cmd.exe" `
            -ArgumentList @("/c", "npm start") `
            -WorkingDirectory $feDir `
            -RedirectStandardOutput $outLog `
            -RedirectStandardError $errLog `
            -WindowStyle Hidden `
            -PassThru
        $tracked.processes += [pscustomobject]@{
            name = "frontend"
            port = 4200
            pid  = $ngProc.Id
            kind = "node"
        }
        if (-not (Wait-HttpOk -Url "http://localhost:4200" -TimeoutSeconds 90)) {
            throw "Frontend Angular (:4200) n'a pas repondu a temps. Consultez $outLog et $errLog."
        }
        Write-Host "  OK frontend (:4200, PID $($ngProc.Id)) demarre." -ForegroundColor Green
    }
}

$tracked | ConvertTo-Json -Depth 5 | Set-Content -Path $PidsFile -Encoding UTF8

Write-Host "`n=== MediLink est pret ===" -ForegroundColor Cyan
Write-Host "  Frontend Angular : http://localhost:4200"
Write-Host "  API Gateway      : http://localhost:8080"
Write-Host "  Eureka Dashboard : http://localhost:8761"
Write-Host "  Keycloak Admin   : http://localhost:8086"
Write-Host "  RabbitMQ Mgmt    : http://localhost:15672"
Write-Host "  Swagger Dossier  : http://localhost:8085/swagger-ui/index.html"
