$ErrorActionPreference = "Stop"

$repo = Split-Path -Parent $PSScriptRoot
$demoDir = Join-Path $repo ".demo"
$pidFiles = @(
  @{ Name = "Web app"; Path = (Join-Path $demoDir "web.pid") },
  @{ Name = "Node relay"; Path = (Join-Path $demoDir "node.pid") }
)

foreach ($pidFile in $pidFiles) {
  if (-not (Test-Path $pidFile.Path)) {
    Write-Host "$($pidFile.Name) is not running"
    continue
  }

  $savedPid = Get-Content $pidFile.Path -ErrorAction SilentlyContinue
  if ($savedPid) {
    $process = Get-Process -Id $savedPid -ErrorAction SilentlyContinue
    if ($process) {
      Stop-Process -Id $savedPid -Force
      Write-Host "$($pidFile.Name) stopped (PID $savedPid)"
    } else {
      Write-Host "$($pidFile.Name) pid file existed, but process was already gone"
    }
  }

  Remove-Item $pidFile.Path -ErrorAction SilentlyContinue
}
