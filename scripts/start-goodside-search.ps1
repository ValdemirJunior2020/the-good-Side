$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
  & docker compose -p goodside-search -f infra/search/compose.yml up -d
  if ($LASTEXITCODE -ne 0) { throw "Search container startup failed" }
  $ready = $false
  for ($i=0; $i -lt 30; $i++) {
    try {
      $r = Invoke-RestMethod -Uri "http://127.0.0.1:8796/search?q=animal%20rescue&format=json" -TimeoutSec 15
      if ($null -ne $r.results) { Write-Host "Search API ready; results: $($r.results.Count)"; $ready = $true; break }
    } catch {}
    Start-Sleep -Seconds 2
  }
  if (-not $ready) { throw "Search API not ready; inspect docker compose logs" }
  & npm.cmd run web:research -w @goodside/research -- --dry-run
  if ($LASTEXITCODE -ne 0) { throw "Research dry run failed" }
} finally { Pop-Location }
