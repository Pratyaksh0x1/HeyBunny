$listeners=Get-NetTCPConnection -LocalPort 9092 -State Listen -ErrorAction SilentlyContinue
foreach($listener in $listeners){
    $process=Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)" -ErrorAction SilentlyContinue
    if($process -and $process.Name -eq 'java.exe' -and $process.CommandLine.Contains('kafka.Kafka') -and $process.CommandLine.Contains('scripts/kafka.properties')){
        Stop-Process -Id $process.ProcessId
        Write-Host 'Stopped local HeyBunny Kafka broker. The Kafka data remains on disk.'
    }
}
