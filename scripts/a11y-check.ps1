# NUVORA — Pemeriksaan aksesibilitas statis (Tahap 6)
$ErrorActionPreference = "Stop"
$base = "http://localhost:3000"
$script:pass = 0
$script:fail = 0
function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { Write-Host "  PASS  $name" -ForegroundColor Green; $script:pass++ }
  else { Write-Host "  FAIL  $name  $detail" -ForegroundColor Red; $script:fail++ }
}

$login = (Invoke-WebRequest -Uri "$base/login" -UseBasicParsing -TimeoutSec 60).Content
Check "html berbahasa Indonesia" ($login -match '<html lang="id"') ""
Check "viewport responsif" ($login -match 'name="viewport"') ""
Check "judul halaman deskriptif" ($login -match "Masuk") ""
Check "label input tersedia" (([regex]::Matches($login, '<label')).Count -ge 2) ""
Check "tombol memiliki teks" ($login -match "Masuk</button>") ""

$css = Get-Content -Raw "src\app\globals.css"
Check "indikator fokus terlihat" ($css -match ':focus-visible') ""
Check "dukungan reduced motion" ($css -match 'prefers-reduced-motion') ""
Check "target sentuh minimum 44px" ($css -match 'min-h-\[44px\]') ""

$nav = Get-Content -Raw "src\components\Nav.tsx"
Check "navigasi memiliki aria-label" ($nav -match 'aria-label="Navigasi utama"') ""
Check "aria-current untuk halaman aktif" ($nav -match 'aria-current') ""

$states = Get-Content -Raw "src\components\States.tsx"
Check "status loading dapat dibaca pembaca layar" ($states -match 'role="status"') ""
Check "pesan error menggunakan role alert" ($states -match 'role="alert"') ""

$toast = Get-Content -Raw "src\components\Toast.tsx"
Check "notifikasi mengumumkan ke pembaca layar" ($toast -match 'aria-live="polite"') ""

Write-Host "`nCatatan: deskripsi visual penuh disarankan dengan audit Lighthouse/axe di lingkungan staging." -ForegroundColor Yellow
Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "TOTAL: $($script:pass) lulus, $($script:fail) gagal" -ForegroundColor $(if ($script:fail -eq 0) { "Green" } else { "Red" })
if ($script:fail -gt 0) { exit 1 }
