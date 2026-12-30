# Safe SQLite backup script for local ElderCare development / demos
$ErrorActionPreference = "Stop"
$src = Join-Path $PSScriptRoot "..\prisma\dev.db"
$destDir = Join-Path $PSScriptRoot "..\backups"

if (-not (Test-Path $src)) {
  throw "SQLite database not found at $src"
}
if (-not (Test-Path $destDir)) {
  New-Item -ItemType Directory -Path $destDir | Out-Null
}
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$dest = Join-Path $destDir "eldercare-dev-$stamp.db"
Copy-Item -Path $src -Destination $dest -Force
Write-Host "Backup created: $dest ($((Get-Item $dest).Length) bytes)"
