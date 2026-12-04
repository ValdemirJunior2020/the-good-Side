# Obscura + Ollama worldwide news, separate from the existing AIHOT task.
# Intended to run under the current Windows account every 30 minutes.
$ErrorActionPreference = "Stop"
$repo = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $repo "services\research-worker\data\logs"
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$logFile = Join-Path $logDir ("obscura-" + (Get-Date -Format "yyyy-MM-dd") + ".log")

function Log([string]$line) {
    ("[{0}] {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"),$line) |
        Out-File -LiteralPath $logFile -Append -Encoding utf8
}

$mutex = New-Object System.Threading.Mutex($false, "Local\TheGoodSideObscuraNewsLock")
$ownsLock = $false
try {
    $ownsLock = $mutex.WaitOne(0)
    if (-not $ownsLock) { Log "SKIP: Previous Obscura run is still active"; exit 0 }

    Set-Location $repo
    # Explicitly target the verified local API; do not send to a remote URL
    # found in a developer environment file.
    $env:API_URL = "http://127.0.0.1:8795"
    $env:WORLD_ALLOW_REMOTE_API = "false"

    Log "START: discovery and Ollama screening"
    $tsx = Join-Path $repo "node_modules\.bin\tsx.cmd"
    if (-not (Test-Path -LiteralPath $tsx)) { throw "Local tsx binary not installed: $tsx" }

    & $tsx "services/research-worker/src/world-research.ts" 2>&1 |
        Out-File -LiteralPath $logFile -Append -Encoding utf8
    if ($LASTEXITCODE -ne 0) { throw "Obscura discovery exited $LASTEXITCODE" }

    # Discovery remains useful offline; submission requires an available API.
    try {
        $health = Invoke-RestMethod -Uri "http://127.0.0.1:8795/health" -TimeoutSec 8
        if ($health.status -ne "ok") { throw "Unexpected API health response" }
    } catch {
        Log "SKIP SUBMISSION: Local API at 8795 is unavailable; keeping report for later"
        exit 0
    }

    Log "SUBMIT: eligible stories for automatic Ollama-approved publishing"
    & $tsx "services/research-worker/src/world-submit.ts" "--submit" 2>&1 |
        Out-File -LiteralPath $logFile -Append -Encoding utf8
    if ($LASTEXITCODE -ne 0) { throw "Obscura submission exited $LASTEXITCODE" }
    Log "DONE"
} catch {
    Log ("ERROR: " + $_.Exception.Message)
    exit 1
} finally {
    if ($ownsLock) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}
