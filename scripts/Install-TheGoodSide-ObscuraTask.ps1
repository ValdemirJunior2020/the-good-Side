# Installs ONLY TheGoodSide-ObscuraNews; never touches AIHOT.
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$runner = Join-Path $PSScriptRoot "Run-TheGoodSide-Obscura.ps1"
if (-not (Test-Path -LiteralPath $runner)) { throw "Obscura runner script not found: $runner" }
$task = "TheGoodSide-ObscuraNews"
$command = 'powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + $runner + '"'
Write-Host "Installing independent 30-minute Obscura task ($task)"
# schtasks keeps this as a current-user interactive task without needing a password.
# It runs only when the Windows account is signed in and the PC is awake.
& schtasks.exe /Create /SC MINUTE /MO 30 /TN $task /TR $command /F
if ($LASTEXITCODE -ne 0) { throw "Task registration failed (exit $LASTEXITCODE)" }
& schtasks.exe /Query /TN $task /FO LIST
if ($LASTEXITCODE -ne 0) { throw "Task registration could not be verified" }
Write-Host "Obscura schedule installed. AIHOT task unchanged."
