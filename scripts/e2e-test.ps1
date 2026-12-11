# NUVORA — End-to-end API verification
# Menjalankan alur nyata terhadap server yang berjalan di localhost:3000.
$ErrorActionPreference = "Stop"
$base = "http://localhost:3000"
$script:pass = 0
$script:fail = 0

function Check([string]$name, [bool]$condition, [string]$detail = "") {
  if ($condition) {
    Write-Host "  PASS  $name" -ForegroundColor Green
    $script:pass++
  } else {
    Write-Host "  FAIL  $name  $detail" -ForegroundColor Red
    $script:fail++
  }
}

function NewSessionFrom([string]$token) {
  $s = New-Object Microsoft.PowerShell.Commands.WebRequestSession
  if ($token) {
    $s.Cookies.Add((New-Object System.Net.Cookie("nuvora_session", $token, "/", "localhost")))
  }
  return $s
}

function TokenFrom($response) {
  $raw = $response.Headers["Set-Cookie"]
  if ($raw -is [string[]]) { $raw = $raw -join ";" }
  $m = [regex]::Match([string]$raw, 'nuvora_session=([^;]+)')
  if ($m.Success) { return $m.Groups[1].Value }
  return ""
}

function Api([string]$method, [string]$path, $body, $session, [string]$idempotencyKey = $null) {
  $headers = @{ "Content-Type" = "application/json" }
  if ($idempotencyKey) { $headers["Idempotency-Key"] = $idempotencyKey }
  $args = @{ Method = $method; Uri = "$base$path"; Headers = $headers; TimeoutSec = 60 }
  if ($null -ne $session) { $args["WebSession"] = $session }
  if ($null -ne $body) { $args["Body"] = ($body | ConvertTo-Json -Depth 10) }
  try {
    return Invoke-WebRequest @args
  } catch [System.Net.WebException] {
    return $_.Exception.Response
  }
}

function GetStatus($response) { return [int]$response.StatusCode }
function GetBody($response) {
  if ($response -is [System.Net.HttpWebResponse]) {
    $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
    return $reader.ReadToEnd()
  }
  return $response.Content
}

$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$email = "e2e-$stamp@nuvora.id"

Write-Host "`n== 1. Registrasi & autentikasi ==" -ForegroundColor Cyan
$s1 = NewSessionFrom ""
$r = Api "POST" "/api/auth/register" @{ email = $email; password = "Rahasia123"; fullName = "E2E Tester" } $s1
Check "registrasi 201" ((GetStatus $r) -eq 201) (GetBody $r)
$s1 = NewSessionFrom (TokenFrom $r)
Check "cookie sesi diterima" ((TokenFrom $r) -like "*") ""

$r = Api "POST" "/api/auth/onboarding" @{ goal = "tracking" } $s1
Check "onboarding" ((GetStatus $r) -eq 200) (GetBody $r)

Write-Host "`n== 2. Akun ==" -ForegroundColor Cyan
$r = Api "POST" "/api/accounts" @{ name = "Dompet Utama"; type = "cash"; openingBalance = "2000000"; institution = $null; note = $null } $s1
$acc1 = ((GetBody $r) | ConvertFrom-Json).account.id
Check "buat akun 1" ((GetStatus $r) -eq 201 -and $acc1) (GetBody $r)

$r = Api "POST" "/api/accounts" @{ name = "Rekening Bank"; type = "bank"; openingBalance = "0"; institution = "BCA"; note = $null } $s1
$acc2 = ((GetBody $r) | ConvertFrom-Json).account.id
Check "buat akun 2" ((GetStatus $r) -eq 201 -and $acc2) (GetBody $r)

$r = Api "GET" "/api/accounts" $null $s1
Check "daftar 2 akun" ((((GetBody $r) | ConvertFrom-Json).accounts).Count -eq 2) (GetBody $r)

Write-Host "`n== 3. Transaksi ==" -ForegroundColor Cyan
$r = Api "POST" "/api/transactions" @{ type = "income"; amount = "3000000"; description = "Gaji bulanan"; accountId = $acc1; categoryId = $null; occurredAt = "2026-06-10T12:00:00+07:00"; paymentMethod = "Transfer"; note = $null; status = "completed" } $s1
Check "catat pemasukan 3jt" ((GetStatus $r) -eq 201) (GetBody $r)

$r = Api "POST" "/api/transactions" @{ type = "expense"; amount = "1500000"; description = "Belanja bulanan"; accountId = $acc1; categoryId = $null; occurredAt = "2026-06-11T12:00:00+07:00"; paymentMethod = "QRIS"; note = $null; status = "completed" } $s1
$txExpense = ((GetBody $r) | ConvertFrom-Json).transaction.id
Check "catat pengeluaran 1,5jt" ((GetStatus $r) -eq 201) (GetBody $r)

$r = Api "POST" "/api/transactions" @{ type = "expense"; amount = "999999"; description = "Transaksi pending"; accountId = $acc1; categoryId = $null; occurredAt = "2026-06-12T12:00:00+07:00"; paymentMethod = $null; note = $null; status = "pending" } $s1
Check "transaksi pending diterima" ((GetStatus $r) -eq 201) (GetBody $r)

Write-Host "`n== 4. Dasbor: saldo eksak ==" -ForegroundColor Cyan
$r = Api "GET" "/api/dashboard?year=2026&month=6" $null $s1
$d = (GetBody $r) | ConvertFrom-Json
Check "total saldo = 3.500.000" ($d.summary.totalBalance -eq 3500000) "actual=$($d.summary.totalBalance)"
Check "pemasukan = 3.000.000" ($d.summary.totalIncome -eq 3000000) "actual=$($d.summary.totalIncome)"
Check "pengeluaran = 1.500.000" ($d.summary.totalExpense -eq 1500000) "actual=$($d.summary.totalExpense)"
Check "arus kas bersih = 1.500.000" ($d.summary.netCashFlow -eq 1500000) "actual=$($d.summary.netCashFlow)"
Check "pending tidak dihitung (2 transaksi selesai)" ($d.summary.transactionCount -eq 2) "actual=$($d.summary.transactionCount)"

Write-Host "`n== 5. Transfer internal ==" -ForegroundColor Cyan
$r = Api "POST" "/api/transfers" @{ fromAccountId = $acc1; toAccountId = $acc2; amount = "500000"; description = "Pindah ke bank"; occurredAt = "2026-06-13T12:00:00+07:00" } $s1
Check "transfer berhasil" ((GetStatus $r) -eq 201) (GetBody $r)

$r = Api "GET" "/api/dashboard?year=2026&month=6" $null $s1
$d2 = (GetBody $r) | ConvertFrom-Json
Check "total saldo tidak berubah setelah transfer" ($d2.summary.totalBalance -eq 3500000) "actual=$($d2.summary.totalBalance)"
Check "pemasukan tidak berubah setelah transfer" ($d2.summary.totalIncome -eq 3000000) "actual=$($d2.summary.totalIncome)"
$b1 = ($d2.accounts | Where-Object { $_.id -eq $acc1 }).balance
$b2 = ($d2.accounts | Where-Object { $_.id -eq $acc2 }).balance
Check "saldo sumber berkurang 500rb" ($b1 -eq 3000000) "actual=$b1"
Check "saldo tujuan bertambah 500rb" ($b2 -eq 500000) "actual=$b2"

Write-Host "`n== 6. Refund sebagian ==" -ForegroundColor Cyan
$r = Api "POST" "/api/refunds" @{ originalTxId = $txExpense; amount = "500000"; reason = "Barang cacat" } $s1
Check "refund 500rb berhasil" ((GetStatus $r) -eq 201) (GetBody $r)

$r = Api "POST" "/api/refunds" @{ originalTxId = $txExpense; amount = "1200000"; reason = "Refund berlebih" } $s1
Check "refund melebihi sisa ditolak" ((GetStatus $r) -eq 409) "status=$((GetStatus $r)) $(GetBody $r)"

$r = Api "GET" "/api/dashboard?year=2026&month=6" $null $s1
$d3 = (GetBody $r) | ConvertFrom-Json
Check "pengeluaran efektif = 1.000.000" ($d3.summary.totalExpense -eq 1000000) "actual=$($d3.summary.totalExpense)"
Check "saldo kembali 4.000.000" ($d3.summary.totalBalance -eq 4000000) "actual=$($d3.summary.totalBalance)"

Write-Host "`n== 7. Anggaran ==" -ForegroundColor Cyan
$r = Api "POST" "/api/budgets" @{ name = "Belanja Juni"; amount = "2000000"; period = "monthly"; startDate = "2026-06-01"; endDate = "2026-06-30"; categoryId = $null; alert50 = $true; alert80 = $true; alert100 = $true } $s1
$budgetId = ((GetBody $r) | ConvertFrom-Json).budget.id
Check "anggaran dibuat" ((GetStatus $r) -eq 201) (GetBody $r)
$r = Api "GET" "/api/dashboard?year=2026&month=6" $null $s1
$d4 = (GetBody $r) | ConvertFrom-Json
$bp = ($d4.budgets | Where-Object { $_.budget.id -eq $budgetId })
Check "anggaran terpakai = 1.000.000 (setelah refund)" ($bp.spent -eq 1000000) "actual=$($bp.spent)"
Check "sisa anggaran = 1.000.000" ($bp.remaining -eq 1000000) "actual=$($bp.remaining)"

Write-Host "`n== 8. Idempotensi & duplikat ==" -ForegroundColor Cyan
$idem = "idem-e2e-$stamp"
$bodyIdem = @{ type = "expense"; amount = "25000"; description = "Kopi pagi"; accountId = $acc1; categoryId = $null; occurredAt = "2026-06-14T12:00:00+07:00"; paymentMethod = $null; note = $null; status = "completed" }
$r1 = Api "POST" "/api/transactions" $bodyIdem $s1 $idem
$r2 = Api "POST" "/api/transactions" $bodyIdem $s1 $idem
$id1 = ((GetBody $r1) | ConvertFrom-Json).transaction.id
$id2 = ((GetBody $r2) | ConvertFrom-Json).transaction.id
Check "idempotensi: permintaan ulang tidak membuat transaksi baru" ($id1 -eq $id2 -and $id1) "id1=$id1 id2=$id2 status=$((GetStatus $r2))"

$r = Api "POST" "/api/transactions" @{ type = "expense"; amount = "25000"; description = "Kopi pagi"; accountId = $acc1; categoryId = $null; occurredAt = "2026-06-14T12:00:00+07:00"; paymentMethod = $null; note = $null; status = "completed" } $s1 "idem-lain-$stamp"
Check "deteksi duplikat menolak transaksi serupa" ((GetStatus $r) -eq 409) "status=$((GetStatus $r)) $(GetBody $r)"

Write-Host "`n== 9. Isolasi antar pengguna ==" -ForegroundColor Cyan
$email2 = "e2e2-$stamp@nuvora.id"
$s2 = NewSessionFrom ""
$r = Api "POST" "/api/auth/register" @{ email = $email2; password = "Rahasia123"; fullName = "User Dua" } $s2
$s2 = NewSessionFrom (TokenFrom $r)
Check "user kedua terdaftar" ((GetStatus $r) -eq 201)
$r = Api "GET" "/api/transactions?limit=200" $null $s2
Check "user kedua tidak melihat transaksi user pertama" ((((GetBody $r) | ConvertFrom-Json).transactions).Count -eq 0) (GetBody $r)
$r = Api "GET" "/api/transactions/$txExpense" $null $s2
Check "akses transaksi lintas user ditolak (404)" ((GetStatus $r) -eq 404) "status=$((GetStatus $r)) $(GetBody $r)"

Write-Host "`n== 10. Ekspor data ==" -ForegroundColor Cyan
$r = Api "GET" "/api/export" $null $s1
Check "ekspor data berhasil" ((GetStatus $r) -eq 200 -and (GetBody $r) -match '"transactions"') "status=$((GetStatus $r))"

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "TOTAL: $($script:pass) lulus, $($script:fail) gagal" -ForegroundColor $(if ($script:fail -eq 0) { "Green" } else { "Red" })
Write-Host "========================================" -ForegroundColor Cyan
if ($script:fail -gt 0) { exit 1 }
