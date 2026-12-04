# Installs the pinned Obscura Windows release ONLY inside The Good Side.
# Never touches PATH globally, Docker, Ollama, or existing AIHOT services.
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$version = "v0.2.8"
$archive = "obscura-x86_64-windows.zip"
$base = "https://github.com/h4ckf0r0day/obscura/releases/download/$version"
$destination = Join-Path $root "tools\obscura\$version"
$cache = Join-Path $env:TEMP "the-good-side-obscura-$version"
New-Item -ItemType Directory -Force -Path $cache | Out-Null
$zip = Join-Path $cache $archive
$sums = Join-Path $cache "SHA256SUMS"
Write-Host "Downloading verified Obscura $version into an isolated project folder..."
Invoke-WebRequest -Uri "$base/$archive" -OutFile $zip
Invoke-WebRequest -Uri "$base/SHA256SUMS" -OutFile $sums
$expected = (Get-Content $sums | Where-Object { $_ -match ([regex]::Escape($archive) + '$') } | Select-Object -First 1) -split '\s+'
if (!$expected -or $expected.Count -lt 2) { throw "Archive checksum not found in official SHA256SUMS" }
$actual = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLowerInvariant()
if ($actual -ne $expected[0].ToLowerInvariant()) { throw "Obscura checksum mismatch. Nothing installed." }
New-Item -ItemType Directory -Force -Path $destination | Out-Null
Expand-Archive -LiteralPath $zip -DestinationPath $destination -Force
$bin = Get-ChildItem $destination -Filter "obscura.exe" -File -Recurse | Select-Object -First 1
$worker = Get-ChildItem $destination -Filter "obscura-worker.exe" -File -Recurse | Select-Object -First 1
if (!$bin -or !$worker) { throw "Incomplete Obscura archive. Do not run the browser." }
if ($bin.DirectoryName -ne $worker.DirectoryName) { throw "Browser and worker must be in the same directory." }
Write-Host "Installed to: $($bin.DirectoryName)"
Write-Host "Browser: $($bin.FullName)"
Write-Host "Worker: $($worker.FullName)"
& $bin.FullName --help | Select-Object -First 12
Write-Host "Existing AIHOT/Ollama pipelines were not modified."
