param(
    [switch]$StopDockerIdentite
)

$ErrorActionPreference = "Continue"
$RootDir = Split-Path -Parent $PSScriptRoot
$PidsFile = Join-Path $RootDir ".medilink\pids.json"

Write-Host "=== Arret des processus MediLink lances par le script ===" -ForegroundColor Cyan

if (-not (Test-Path $PidsFile)) {
    Write-Host "Aucun fichier de suivi (.medilink\pids.json) trouve. Rien a arreter." -ForegroundColor Yellow
    exit 0
}

$state = Get-Content $PidsFile -Raw | ConvertFrom-Json
$remaining = @()

foreach ($entry in @($state.processes)) {
    $pidVal = [int]$entry.pid
    $proc = Get-Process -Id $pidVal -ErrorAction SilentlyContinue
    if (-not $proc) {
        Write-Host "  - $($entry.name) (PID $pidVal) deja arrete." -ForegroundColor DarkGray
        continue
    }

    Write-Host "  Arret de $($entry.name) (port $($entry.port), PID $pidVal)..." -ForegroundColor Yellow
    if ($entry.kind -eq "node") {
        & taskkill /PID $pidVal /T /F *> $null
    } else {
        Stop-Process -Id $pidVal -Force -ErrorAction SilentlyContinue
    }
    Start-Sleep -Milliseconds 300
    if (Get-Process -Id $pidVal -ErrorAction SilentlyContinue) {
        $remaining += $entry
        Write-Warning "Impossible d'arreter $($entry.name) (PID $pidVal)."
    } else {
        Write-Host "  OK $($entry.name) arrete." -ForegroundColor Green
    }
}

if ($StopDockerIdentite -or $state.dockerStarted -eq $true) {
    Write-Host "  Arret des conteneurs Docker identite (sans supprimer les volumes)..." -ForegroundColor Yellow
    Push-Location $RootDir
    try {
        docker compose stop
    } finally {
        Pop-Location
    }
}

if ($remaining.Count -eq 0) {
    Remove-Item $PidsFile -Force -ErrorAction SilentlyContinue
} else {
    @{
        startedAt     = $state.startedAt
        dockerStarted = $false
        processes     = $remaining
    } | ConvertTo-Json -Depth 5 | Set-Content -Path $PidsFile -Encoding UTF8
}

Write-Host "Arret termine (bases PostgreSQL et MongoDB preservees)." -ForegroundColor Cyan
