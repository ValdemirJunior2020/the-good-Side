# Autonomous web research; retain the existing 30-minute Windows Scheduled Task.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$log = Join-Path $root "goodside-import.log"
$mutex = New-Object System.Threading.Mutex($false, "Local\TheGoodSide-AIHOT-Import")
$locked = $false
try {
  $locked = $mutex.WaitOne(0)
  if (-not $locked) { Add-Content -LiteralPath $log -Value "Skipping overlapping importer run"; return }
  Push-Location -LiteralPath $root
  try {
    Add-Content -LiteralPath $log -Value ("Import start: {0}" -f (Get-Date -Format o))
    if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw "npm.cmd missing from PATH" }
    $previousPreference = $ErrorActionPreference
    try {
      $ErrorActionPreference = "Continue"
      & npm.cmd run web:research -w @goodside/research 2>&1 | ForEach-Object { Add-Content -LiteralPath $log -Value "$_" }
      $exitCode = $LASTEXITCODE
    } finally { $ErrorActionPreference = $previousPreference }
    Add-Content -LiteralPath $log -Value ("Import finished: {0}; exit={1}" -f (Get-Date -Format o), $exitCode)
  } finally { Pop-Location }
  exit $exitCode
} catch {
  Add-Content -LiteralPath $log -Value ("Importer ERROR: {0}" -f $_.Exception.Message)
  throw
} finally {
  if ($locked) { $mutex.ReleaseMutex() }
  $mutex.Dispose()
}
