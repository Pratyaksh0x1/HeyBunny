$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location $root
if(Get-NetTCPConnection -LocalPort 9092 -State Listen -ErrorAction SilentlyContinue){Write-Host 'Kafka port 9092 is already listening';return}
$libs=Join-Path $root 'data/kafka-libs'
if(!(Test-Path (Join-Path $libs 'kafka_2.13-3.9.1.jar'))){
    $env:MAVEN_OPTS='-Xmx384m -XX:+UseSerialGC -XX:ActiveProcessorCount=2'
    mvn -q -f scripts/kafka-pom.xml dependency:copy-dependencies "-DoutputDirectory=$libs" '-DincludeScope=runtime'
    if($LASTEXITCODE -ne 0){throw 'Kafka dependencies could not be installed'}
}
$cp=Join-Path $libs '*'
if(!(Test-Path 'data/kafka/meta.properties')){
    $clusterId=(& java -Xmx128m -cp $cp kafka.tools.StorageTool random-uuid | Select-Object -Last 1).Trim()
    & java -Xmx256m -cp $cp kafka.tools.StorageTool format -t $clusterId -c scripts/kafka.properties
    if($LASTEXITCODE -ne 0){throw 'Kafka storage initialization failed'}
}
New-Item -ItemType Directory -Path 'logs' -Force | Out-Null
$javaArgs=@('-Xms64m','-Xmx256m','-XX:+UseSerialGC','-XX:ActiveProcessorCount=2','-cp',('"'+$cp+'"'),'kafka.Kafka','scripts/kafka.properties')
$p=Start-Process -FilePath java -ArgumentList $javaArgs -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput (Join-Path $root 'logs/kafka.log') -RedirectStandardError (Join-Path $root 'logs/kafka.err.log') -PassThru
for($i=0;$i -lt 60;$i++){
    if(Get-NetTCPConnection -LocalPort 9092 -State Listen -ErrorAction SilentlyContinue){Write-Host 'Kafka KRaft broker listening on 9092';return}
    Start-Sleep -Seconds 1
}
throw 'Kafka startup timed out. Inspect logs/kafka.err.log.'
