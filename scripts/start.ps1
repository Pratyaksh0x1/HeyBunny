param([switch]$Kafka,[switch]$Chaos,[switch]$Full,[ValidateSet('adaptive','none','static','resilience4j')][string]$Mode='adaptive')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
if($Kafka.IsPresent){& "$PSScriptRoot/start-kafka.ps1"}
$jar = Join-Path $root 'target/heybunni-1.0.0-SNAPSHOT.jar'
if (!(Test-Path $jar)) { mvn -q -DskipTests package; if ($LASTEXITCODE -ne 0) { throw 'Build failed' } }
$logDir = Join-Path $root 'logs'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$roles = @('catalog','search','cart','order','payment','inventory','auth','notification','recommendation','analytics','review','shipping','bff','gateway')
$processes = @()
if (!(Get-NetTCPConnection -LocalPort 8120 -State Listen -ErrorAction SilentlyContinue)) {
    $bank=Start-Process -FilePath 'python' -ArgumentList 'scripts/banking.py' -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir 'banking.log') -RedirectStandardError (Join-Path $logDir 'banking.err.log') -PassThru
    $processes += @{role='banking';pid=$bank.Id;port=8120}
}
if(!$Full.IsPresent){
    if(Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue){write-host 'Gateway already listening';return}
    $args=@('-Xms96m','-Xmx512m','-XX:+UseSerialGC','-Xss512k','-XX:ActiveProcessorCount=4','-jar',('"'+$jar+'"'),'--heybunni.compact=true',"--heybunni.kafka-enabled=$($Kafka.IsPresent.ToString().ToLower())","--heybunni.chaos-enabled=$($Chaos.IsPresent.ToString().ToLower())","--heybunni.resilience-mode=$Mode")
    $p=Start-Process -FilePath 'java' -ArgumentList $args -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir 'compact.log') -RedirectStandardError (Join-Path $logDir 'compact.err.log') -PassThru
    $processes+=@{role='compact';pid=$p.Id;port=8100}
    $processes | ConvertTo-Json | Set-Content (Join-Path $logDir 'processes.json')
    Write-Host "Started compact local cluster (PID $($p.Id)); gateway will become available after all 12 services initialize."
    return
}
for ($i=0; $i -lt $roles.Count; $i++) {
    $role = $roles[$i]
    $port = if ($role -eq 'bff') {8081} elseif ($role -eq 'gateway') {8080} else {8100+$i}
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { Write-Host "$role already listening on $port"; continue }
    $args = @('-Xms24m','-Xmx96m','-XX:+UseSerialGC','-Xss512k','-XX:ActiveProcessorCount=2','-jar',('"'+$jar+'"'),"--server.port=$port","--heybunni.role=$role","--spring.application.name=$role","--spring.kafka.consumer.group-id=$role", "--heybunni.kafka-enabled=$($Kafka.IsPresent.ToString().ToLower())","--heybunni.chaos-enabled=$($Chaos.IsPresent.ToString().ToLower())","--heybunni.resilience-mode=$Mode")
    if ($role -eq 'gateway') {$args += '--spring.profiles.active=gateway'}
    $p = Start-Process -FilePath 'java' -ArgumentList $args -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $logDir "$role.log") -RedirectStandardError (Join-Path $logDir "$role.err.log") -PassThru
    $processes += @{role=$role;pid=$p.Id;port=$port}
    Write-Host "Started $role on $port (PID $($p.Id))"
    $processes | ConvertTo-Json | Set-Content (Join-Path $logDir 'processes.json')
    Start-Sleep -Milliseconds 800
}
$processes | ConvertTo-Json | Set-Content (Join-Path $logDir 'processes.json')
