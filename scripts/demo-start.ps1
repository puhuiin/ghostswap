$ErrorActionPreference = "Stop"

$repo = Split-Path -Parent $PSScriptRoot
$demoDir = Join-Path $repo ".demo"
$nodeLogFile = Join-Path $demoDir "node.log"
$webLogFile = Join-Path $demoDir "web.log"
$nodePidFile = Join-Path $demoDir "node.pid"
$webPidFile = Join-Path $demoDir "web.pid"
$nodeBuild = Join-Path $repo "apps\node\dist\apps\node\src\index.js"
$webBuild = Join-Path $repo "apps\web\.next\BUILD_ID"

New-Item -ItemType Directory -Force $demoDir | Out-Null
Set-Content -Path $nodeLogFile -Value ""
Set-Content -Path $webLogFile -Value ""

if (-not (Test-Path $nodeBuild) -or -not (Test-Path $webBuild)) {
  Write-Host "Build artifacts missing. Running npm run build..."
  Push-Location $repo
  try {
    npm run build
  } finally {
    Pop-Location
  }
}

function Start-DemoProcess {
  param(
    [string]$Name,
    [string]$LauncherCommand,
    [string]$PidPath
  )

  if (Test-Path $PidPath) {
    $existingPid = Get-Content $PidPath -ErrorAction SilentlyContinue
    if ($existingPid) {
      $existingProcess = Get-Process -Id $existingPid -ErrorAction SilentlyContinue
      if ($existingProcess) {
        Write-Host "$Name already running (PID $existingPid)"
        return
      }
    }
  }

  $process = Start-Process `
    -FilePath "C:\WINDOWS\System32\cmd.exe" `
    -ArgumentList @("/k", $LauncherCommand) `
    -WorkingDirectory $repo `
    -PassThru

  Set-Content -Path $PidPath -Value $process.Id
  Write-Host "$Name started (PID $($process.Id))"
}

Start-DemoProcess -Name "Node relay" -LauncherCommand "scripts\\run-node.cmd" -PidPath $nodePidFile
Start-DemoProcess -Name "Web app" -LauncherCommand "scripts\\run-web.cmd" -PidPath $webPidFile

Write-Host ""
Write-Host "Demo startup requested."
Write-Host "Web:  http://localhost:3000"
Write-Host "Node: http://localhost:8787/health"
