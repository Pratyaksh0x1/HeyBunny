$root = Split-Path -Parent $PSScriptRoot
$file = Join-Path $root 'logs/processes.json'
if (Test-Path -LiteralPath $file) {
    $entries=Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
    foreach($entry in $entries){
        $listeners=Get-NetTCPConnection -LocalPort $entry.port -State Listen -ErrorAction SilentlyContinue
        foreach($listener in $listeners){
            $proc=Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)" -ErrorAction SilentlyContinue
            if($proc -and (($proc.Name -eq 'java.exe' -and $proc.CommandLine.Contains('heybunni-1.0.0-SNAPSHOT.jar') -and ($proc.CommandLine.Contains("--heybunni.role=$($entry.role)") -or ($entry.role -eq 'compact' -and $proc.CommandLine.Contains('--heybunni.compact=true')))) -or ($entry.role -eq 'banking' -and $proc.Name -eq 'python.exe' -and $proc.CommandLine.Contains('scripts/banking.py')))) { Stop-Process -Id $proc.ProcessId }
        }
    }
}
