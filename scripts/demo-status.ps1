$ErrorActionPreference = "Continue"

$repo = Split-Path -Parent $PSScriptRoot
$demoDir = Join-Path $repo ".demo"

function Read-PidStatus {
  param(
    [string]$Name,
    [string]$PidPath
  )

  if (-not (Test-Path $PidPath)) {
    Write-Host "${Name}: not started"
    return
  }

  $savedPid = Get-Content $PidPath -ErrorAction SilentlyContinue
  $process = if ($savedPid) { Get-Process -Id $savedPid -ErrorAction SilentlyContinue } else { $null }

  if ($process) {
    Write-Host "${Name}: running (PID $savedPid)"
  } else {
    Write-Host "${Name}: pid file found, process missing"
  }
}

Read-PidStatus -Name "Web app" -PidPath (Join-Path $demoDir "web.pid")
Read-PidStatus -Name "Node relay" -PidPath (Join-Path $demoDir "node.pid")

Write-Host ""

try {
  $nodeHealth = Invoke-RestMethod -Uri "http://localhost:8787/health" -TimeoutSec 3
  Write-Host "Node health: ok=$($nodeHealth.ok) rooms=$($nodeHealth.rooms) players=$($nodeHealth.players)"
} catch {
  Write-Host "Node health: unavailable"
}

try {
  $webHeaders = curl.exe -I --max-time 5 http://localhost:3000 2>$null
  $statusLine = $webHeaders | Select-Object -First 1

  if ($statusLine -match "HTTP/\S+\s+(\d{3})") {
    Write-Host "Web health: HTTP $($Matches[1])"
  } else {
    Write-Host "Web health: reachable"
  }
} catch {
  Write-Host "Web health: unavailable"
}
