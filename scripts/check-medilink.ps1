$ErrorActionPreference = "Continue"

$checks = @(
    @{ Name = "RabbitMQ Mgmt";       Port = 15672; Url = "http://localhost:15672/api/overview"; Accept = "json"; Auth = $true; Expect = "rabbitmq_version" },
    @{ Name = "Keycloak (medilink)"; Port = 8086;  Url = "http://localhost:8086/realms/medilink"; Expect = "medilink" },
    @{ Name = "Eureka Server";       Port = 8761;  Url = "http://localhost:8761/actuator/health"; Expect = "UP" },
    @{ Name = "API Gateway";         Port = 8080;  Url = "http://localhost:8080/actuator/health"; Expect = "UP" },
    @{ Name = "Identite (FastAPI)";  Port = 8081;  Url = "http://localhost:8081/health";          Expect = "ok" },
    @{ Name = "Rendez-vous";         Port = 8082;  Url = "http://localhost:8082/actuator/health"; Expect = "UP" },
    @{ Name = "Facturation";         Port = 8083;  Url = "http://localhost:8083/actuator/health"; Expect = "UP" },
    @{ Name = "Cabinet";             Port = 8084;  Url = "http://localhost:8084/actuator/health"; Expect = "UP" },
    @{ Name = "Dossier medical";     Port = 8085;  Url = "http://localhost:8085/actuator/health"; Expect = "UP" },
    @{ Name = "Frontend Angular";    Port = 4200;  Url = "http://localhost:4200";                 Expect = "<title>" }
)

Write-Host "=== Verification de sante MediLink ===" -ForegroundColor Cyan
$failures = 0

foreach ($c in $checks) {
    try {
        $headers = @{}
        if ($c.Auth) {
            $rmqUser = if ($env:RABBITMQ_USER) { $env:RABBITMQ_USER } else { "medilink" }
            $rmqPass = if ($env:RABBITMQ_PASSWORD) { $env:RABBITMQ_PASSWORD } else { "medilink" }
            $pair = [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes("${rmqUser}:${rmqPass}"))
            $headers["Authorization"] = "Basic $pair"
        }
        $resp = Invoke-WebRequest -Uri $c.Url -Headers $headers -UseBasicParsing -TimeoutSec 4
        $bodyText = if ($resp.Content -is [byte[]]) { [System.Text.Encoding]::UTF8.GetString($resp.Content) } else { [string]$resp.Content }
        $ok = ($resp.StatusCode -eq 200) -and ($bodyText -match [regex]::Escape($c.Expect))
        if ($ok) {
            Write-Host ("  [OK]     {0,-20} :{1} -> {2}" -f $c.Name, $c.Port, $c.Url) -ForegroundColor Green
        } else {
            $failures++
            Write-Host ("  [ECHEC]  {0,-20} :{1} -> HTTP {2}" -f $c.Name, $c.Port, $resp.StatusCode) -ForegroundColor Red
        }
    } catch {
        $failures++
        Write-Host ("  [ECHEC]  {0,-20} :{1} -> Inaccessible ({2})" -f $c.Name, $c.Port, $_.Exception.Message) -ForegroundColor Red
    }
}

Write-Host "`n=== Services enregistres dans Eureka (:8761) ===" -ForegroundColor Cyan
try {
    $eureka = Invoke-RestMethod -Uri "http://localhost:8761/eureka/apps" -Headers @{ Accept = "application/json" } -TimeoutSec 4
    $apps = @($eureka.applications.application)
    $expected = @("GATEWAY", "RENDEZVOUS-SERVICE", "FACTURATION-SERVICE", "CABINET-SERVICE", "DOSSIER-SERVICE")
    foreach ($name in $expected) {
        $found = $apps | Where-Object { $_.name -eq $name }
        if ($found) {
            $instances = @($found.instance)
            $upCount = @($instances | Where-Object { $_.status -eq "UP" }).Count
            Write-Host ("  [UP]     {0,-22} ({1} instance(s))" -f $name, $upCount) -ForegroundColor Green
        } else {
            $failures++
            Write-Host ("  [ABSENT] {0,-22} non enregistre" -f $name) -ForegroundColor Red
        }
    }
} catch {
    $failures++
    Write-Host "  [ECHEC]  Impossible d'interroger Eureka (/eureka/apps)." -ForegroundColor Red
}

Write-Host "`n=== Routage via API Gateway (:8080) ===" -ForegroundColor Cyan
$gwChecks = @(
    @{ Route = "/api/utilisateurs/ping"; Service = "identite-service" },
    @{ Route = "/api/rendezvous/ping";   Service = "rendezvous-service" },
    @{ Route = "/api/factures/ping";     Service = "facturation-service" },
    @{ Route = "/api/cabinets/ping";     Service = "cabinet-service" },
    @{ Route = "/api/documents/ping";    Service = "dossier-service" }
)
foreach ($g in $gwChecks) {
    try {
        $r = Invoke-WebRequest -Uri ("http://localhost:8080" + $g.Route) -UseBasicParsing -TimeoutSec 4
        if ($r.StatusCode -eq 200) {
            Write-Host ("  [OK]     {0,-24} -> {1}" -f $g.Route, $r.Content.Trim()) -ForegroundColor Green
        } else {
            $failures++
            Write-Host ("  [ECHEC]  {0,-24} -> HTTP {1}" -f $g.Route, $r.StatusCode) -ForegroundColor Red
        }
    } catch {
        $failures++
        Write-Host ("  [ECHEC]  {0,-24} -> {1}" -f $g.Route, $_.Exception.Message) -ForegroundColor Red
    }
}

if ($failures -gt 0) {
    Write-Host "`nResultat : $failures verification(s) en echec." -ForegroundColor Red
    exit 1
}

Write-Host "`nResultat : Tous les services MediLink sont sains et operationnels." -ForegroundColor Green
exit 0
