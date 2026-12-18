param([switch]$Full,[switch]$Kafka,[switch]$Chaos,[switch]$NoKafka,[switch]$NoChaos)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location $root

# Windows locks a JAR while Java is running. Reuse this project's backend
# on subsequent launches, including while it is still starting.
$jar=Join-Path $root 'target/heybunni-1.0.0-SNAPSHOT.jar'
$backend=@(Get-CimInstance Win32_Process -Filter "Name='java.exe'" |
    Where-Object { $_.CommandLine -and $_.CommandLine.IndexOf($jar,[StringComparison]::OrdinalIgnoreCase) -ge 0 })
if($backend.Count -eq 0 -and (Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue)){
    throw 'Port 8080 is occupied by another process. Free the port before starting HeyBunny.'
}

if(!(Test-Path -LiteralPath 'data/catalog.db')){
    python scripts/seed-local.py
    if($LASTEXITCODE -ne 0){throw 'Catalog setup failed'}
}
if($backend.Count -eq 0){
    $env:MAVEN_OPTS='-Xmx384m -XX:+UseSerialGC -XX:ActiveProcessorCount=2'
    mvn -q package
    if($LASTEXITCODE -ne 0){throw 'Backend build failed. Read the Maven error above.'}
}
else {
    Write-Host 'HeyBunny backend is already running. Reusing it; no Maven rebuild needed.'
}
python scripts/create-admin.py
if($LASTEXITCODE -ne 0){throw 'Admin setup failed'}
if($backend.Count -eq 0){
    & "$PSScriptRoot/start.ps1" -Full:$($Full.IsPresent) -Kafka:$(!$NoKafka.IsPresent) -Chaos:$(!$NoChaos.IsPresent)
}
elseif(!$NoKafka.IsPresent){
    & "$PSScriptRoot/start-kafka.ps1"
}

Write-Host 'Waiting for the gateway on port 8080...'
$ready=$false
$deadline=(Get-Date).AddSeconds(120)
while((Get-Date) -lt $deadline){
    try {
        $health=Invoke-RestMethod -Uri 'http://127.0.0.1:8080/actuator/health' -TimeoutSec 2 -ErrorAction Stop
        if($health.status -eq 'UP'){
            $ready=$true
            break
        }
    } catch {}
    Start-Sleep -Seconds 1
}
if(!$ready){throw 'HeyBunny gateway did not become healthy. Inspect logs/compact.err.log or logs/gateway.err.log.'}

Set-Location (Join-Path $root 'frontend')
$listener=Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue
if($listener){
    $vite=Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
        Where-Object { $_.ProcessId -in $listener.OwningProcess -and $_.CommandLine -and
            $_.CommandLine.IndexOf((Join-Path $root 'frontend'),[StringComparison]::OrdinalIgnoreCase) -ge 0 }
    if(!$vite){throw 'Port 5173 is occupied by another process. Free the port before starting HeyBunny.'}
    Write-Host 'HeyBunny frontend is already running.'
    Write-Host 'Storefront: http://127.0.0.1:5173'
    Write-Host 'Admin:      http://127.0.0.1:5173/#admin'
    return
}
if(!(Test-Path -LiteralPath 'node_modules')){
    npm ci
    if($LASTEXITCODE -ne 0){throw 'Frontend dependency installation failed'}
}
Write-Host 'Storefront: http://127.0.0.1:5173'
Write-Host 'Admin:      http://127.0.0.1:5173/#admin'
npm run dev -- --strictPort
