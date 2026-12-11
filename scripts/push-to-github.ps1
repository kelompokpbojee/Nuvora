param(
  [Parameter(Mandatory = $true)]
  [string]$RepoUrl
)

$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

Write-Host "== Inisialisasi git ==" -ForegroundColor Cyan
if (-not (Test-Path ".git")) { git init }

Write-Host "== Stage file ==" -ForegroundColor Cyan
git add .
$staged = git diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
  git commit -m "NUVORA v1.0 - MVP"
} else {
  Write-Host "Tidak ada perubahan baru untuk di-commit." -ForegroundColor Yellow
}

Write-Host "== Remote ==" -ForegroundColor Cyan
$remotes = git remote
if ($remotes -contains "origin") {
  git remote set-url origin $RepoUrl
} else {
  git remote add origin $RepoUrl
}
git branch -M main

Write-Host "== Sinkronisasi dengan README di GitHub (jika ada) ==" -ForegroundColor Cyan
try {
  git pull origin main --allow-unrelated-histories --no-edit
} catch {
  Write-Host "Tidak ada branch main di remote atau sudah sinkron. Lanjut push." -ForegroundColor Yellow
}

Write-Host "== Push ==" -ForegroundColor Cyan
git push -u origin main

Write-Host "SELESAI. Cek di browser: $RepoUrl" -ForegroundColor Green
