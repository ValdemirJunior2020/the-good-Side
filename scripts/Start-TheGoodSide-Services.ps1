# Called at Windows logon by START-THE-GOOD-SIDE.bat.
# Does not kill, replace or alter any running applications or AIHOT.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $root "services\research-worker\data\logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
function IsHealthy([string]$url) {
 try {
  $r=Invoke-RestMethod -Uri $url -TimeoutSec 3
  return ($r.status -eq "ok" -or $r.version -ne $null)
 } catch { return $false }
}
Write-Host "The Good Side startup"
# Avoid duplicate Ollama processes.
if (IsHealthy "http://127.0.0.1:11434/api/version") {
 Write-Host "Ollama already running."
} else {
 $ollama=Get-Command "ollama.exe" -ErrorAction SilentlyContinue
 if ($ollama) {
  Start-Process -FilePath $ollama.Source -ArgumentList "serve" -WindowStyle Minimized -WorkingDirectory $root
  Write-Host "Started Ollama."
 } else {
  Write-Warning "ollama.exe not found in PATH; open your existing Ollama app."
 }
}
# API must be the actual Good Side server; do not kill another owner of port 8795.
if (IsHealthy "http://127.0.0.1:8795/health") {
 Write-Host "Good Side API already running on 8795."
} else {
 $occupied = Get-NetTCPConnection -LocalPort 8795 -State Listen -ErrorAction SilentlyContinue
 if ($occupied) {
  Write-Warning "Port 8795 is occupied, but the API health check failed. Not replacing it."
 } else {
  $npm=Get-Command "npm.cmd" -ErrorAction SilentlyContinue
  if (-not $npm) { throw "npm.cmd not found in PATH" }
  # Start workspace from its own folder so dotenv reads the services/api/.env.
  $apiPath=Join-Path $root "services\api"
  $env:PORT="8795"
  Start-Process -FilePath $npm.Source -ArgumentList @("run","start") -WorkingDirectory $apiPath -WindowStyle Minimized
  Write-Host "Started The Good Side API on port 8795."
 }
}
Write-Host "Obscura task is independently scheduled every 30 minutes."
Write-Host "Done."
