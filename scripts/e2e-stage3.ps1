# NUVORA — E2E Tahap 3 (aturan, berulang, impor CSV)
$ErrorActionPreference = "Stop"
$base = "http://localhost:3000"
$script:pass = 0
$script:fail = 0

function Check([string]$name, [bool]$ok, [string]$detail = "") {
  if ($ok) { Write-Host "  PASS  $name" -ForegroundColor Green; $script:pass++ }
  else { Write-Host "  FAIL  $name  $detail" -ForegroundColor Red; $script:fail++ }
}
function NewSess($token) {
  $s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
  if ($token) { $s.Cookies.Add((New-Object System.Net.Cookie("nuvora_session", $token, "/", "localhost"))) }
  return $s
}
function Token($r) {
  $raw = $r.Headers["Set-Cookie"]; if ($raw -is [string[]]) { $raw = $raw -join ";" }
  $m = [regex]::Match([string]$raw, 'nuvora_session=([^;]+)'); if ($m.Success) { return $m.Groups[1].Value }; return ""
}
function Api($method, $path, $body, $sess, $idem) {
  $h = @{ "Content-Type" = "application/json" }; if ($idem) { $h["Idempotency-Key"] = $idem }
  $a = @{ Method = $method; Uri = "$base$path"; Headers = $h; WebSession = $sess; TimeoutSec = 60 }
  if ($null -ne $body) { $a["Body"] = ($body | ConvertTo-Json -Depth 12) }
  try { return Invoke-WebRequest @a }
  catch [System.Net.WebException] { return $_.Exception.Response }
}
function Status($r) { return [int]$r.StatusCode }
function Body($r) {
  if ($r -is [System.Net.HttpWebResponse]) { $rd = New-Object System.IO.StreamReader($r.GetResponseStream()); return $rd.ReadToEnd() }
  return $r.Content
}

$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$s = NewSess ""
$r = Api "POST" "/api/auth/register" @{ email = "s3-$stamp@nuvora.id"; password = "Rahasia123"; fullName = "E2E Stage3" } $s
Check "registrasi" ((Status $r) -eq 201) (Body $r)
$s = NewSess (Token $r)
$r = Api "POST" "/api/auth/onboarding" @{ goal = $null } $s
Check "onboarding" ((Status $r) -eq 200)

$r = Api "POST" "/api/accounts" @{ name = "Dompet S3"; type = "cash"; openingBalance = "1000000"; institution = $null; note = $null } $s
$acc = ((Body $r) | ConvertFrom-Json).account.id
Check "buat akun" ((Status $r) -eq 201 -and $acc) (Body $r)

$r = Api "GET" "/api/categories" $null $s
$foodCat = (((Body $r) | ConvertFrom-Json).categories | Where-Object { $_.name -eq "Makanan & Minuman" }).id
Check "kategori bawaan ada" ([bool]$foodCat) (Body $r)

Write-Host "`n== Aturan kategori ==" -ForegroundColor Cyan
$r = Api "POST" "/api/rules" @{ name = "Kopi"; matchType = "contains"; pattern = "kopi"; categoryId = $foodCat; priority = 10 } $s
$ruleId = ((Body $r) | ConvertFrom-Json).rule.id
Check "aturan dibuat" ((Status $r) -eq 201 -and $ruleId) (Body $r)

$r = Api "POST" "/api/transactions" @{ type = "expense"; amount = "25000"; description = "Kopi pagi"; accountId = $acc; categoryId = $null; occurredAt = "2026-10-01T12:00:00+07:00"; paymentMethod = $null; note = $null; status = "completed" } $s
$tx = (Body $r) | ConvertFrom-Json
Check "kategori otomatis dari aturan" ($tx.transaction.categoryId -eq $foodCat) (Body $r)
Check "alasan saran disertakan" ($tx.suggestion.reason -match "Aturan") (Body $r)

$r = Api "PATCH" "/api/rules/$ruleId" @{ isActive = $false } $s
Check "aturan dapat dibatalkan" ((Status $r) -eq 200) (Body $r)
$r = Api "GET" "/api/rules" $null $s
Check "status aturan tersimpan" ((((Body $r) | ConvertFrom-Json).rules | Where-Object { $_.id -eq $ruleId }).isActive -eq $false) (Body $r)

Write-Host "`n== Transaksi berulang ==" -ForegroundColor Cyan
$start = (Get-Date).AddDays(-3).ToString("yyyy-MM-dd")
$r = Api "POST" "/api/recurring" @{ type = "expense"; amount = "100000"; description = "Sewa harian"; accountId = $acc; categoryId = $null; frequency = "daily"; startDate = $start; endDate = $null } $s
$recId = ((Body $r) | ConvertFrom-Json).recurring.id
Check "jadwal dibuat" ((Status $r) -eq 201 -and $recId) (Body $r)

$r = Api "POST" "/api/recurring/execute" $null $s
$exec = (Body $r) | ConvertFrom-Json
Check "eksekusi menghasilkan transaksi" ($exec.processed -ge 3) (Body $r)

$r = Api "POST" "/api/recurring/execute" $null $s
$exec2 = (Body $r) | ConvertFrom-Json
Check "eksekusi ulang tidak menduplikasi" ($exec2.processed -eq 0) (Body $r)

$r = Api "GET" "/api/recurring" $null $s
$logs = ((Body $r) | ConvertFrom-Json).logs
Check "log eksekusi tercatat" (($logs | Measure-Object).Count -ge 3) (Body $r)

Write-Host "`n== Impor CSV ==" -ForegroundColor Cyan
$csv = "tanggal,deskripsi,nominal,jenis`n2026-09-01,Belanja pasar,150000,pengeluaran`n2026-09-02,Transfer masuk,500000,pemasukan"
$r = Api "POST" "/api/imports" @{ consent = $true; filename = "contoh.csv"; csv = $csv; defaultAccountId = $acc } $s
$imp = (Body $r) | ConvertFrom-Json
Check "pratinjau impor" ((Status $r) -eq 201 -and ($imp.preview | Measure-Object).Count -eq 2) (Body $r)
$batchId = $imp.batch.id

$r = Api "POST" "/api/imports/$batchId/commit" @{ rows = @($imp.preview) } $s $null
$commit = (Body $r) | ConvertFrom-Json
Check "commit impor menyimpan transaksi" ((Status $r) -eq 200 -and $commit.imported -eq 2) (Body $r)

$r = Api "GET" "/api/imports" $null $s
$b = (((Body $r) | ConvertFrom-Json).batches | Where-Object { $_.id -eq $batchId })
Check "status batch completed" ($b.status -eq "completed") (Body $r)
Check "jumlah baris tercatat" ($b.importedRows -eq 2) (Body $r)

$r = Api "POST" "/api/imports/$batchId/revoke" $null $s
Check "izin impor dicabut" ((Status $r) -eq 200) (Body $r)
$r = Api "GET" "/api/imports" $null $s
$b = (((Body $r) | ConvertFrom-Json).batches | Where-Object { $_.id -eq $batchId })
Check "status batch revoked" ($b.status -eq "revoked") (Body $r)

Write-Host "`n== Invarian keuangan tetap benar ==" -ForegroundColor Cyan
$r = Api "GET" "/api/dashboard?year=2026&month=10" $null $s
$d = (Body $r) | ConvertFrom-Json
Check "saldo = 1jt - 25rb - 4x100rb + 500rb - 150rb = 925.000" ($d.summary.totalBalance -eq 925000) "actual=$($d.summary.totalBalance)"

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "TOTAL: $($script:pass) lulus, $($script:fail) gagal" -ForegroundColor $(if ($script:fail -eq 0) { "Green" } else { "Red" })
if ($script:fail -gt 0) { exit 1 }
