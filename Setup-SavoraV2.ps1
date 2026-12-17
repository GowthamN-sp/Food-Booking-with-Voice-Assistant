param([switch]$BackendChecks)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root
Write-Host 'Savora V2 local validation (no push, no deployment, no production database writes)' -ForegroundColor Cyan
Write-Host 'Source branch:'
git status --short
if ($LASTEXITCODE -ne 0) {throw 'Git working tree unavailable'}
Push-Location (Join-Path $root 'FrontEnd')
try {
  npm ci
  if ($LASTEXITCODE -ne 0) {throw 'Frontend dependency install failed'}
  npm run build
  if ($LASTEXITCODE -ne 0) {throw 'Frontend build failed'}
  npm run lint
  if ($LASTEXITCODE -ne 0) {throw 'Frontend lint failed'}
} finally {Pop-Location}
if ($BackendChecks) {
  Write-Host 'Backend checks only; environment must use a LOCAL/TEST database.' -ForegroundColor Yellow
  if ($env:DATABASE_URL -match 'neon.tech|render.com') {throw 'Refusing backend checks with hosted DATABASE_URL. Configure an isolated test database.'}
  Push-Location (Join-Path $root 'Backend')
  try {
    python manage.py check
    if ($LASTEXITCODE -ne 0) {throw 'Django system check failed'}
    python manage.py makemigrations --check --dry-run
    if ($LASTEXITCODE -ne 0) {throw 'Uncommitted Django migration changes detected'}
    python manage.py test
    if ($LASTEXITCODE -ne 0) {throw 'Django tests failed'}
  } finally {Pop-Location}
}
Write-Host 'Local validation completed. Verify manually before pushing.' -ForegroundColor Green
