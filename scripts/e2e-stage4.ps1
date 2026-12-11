# NUVORA — E2E Tahap 4 (sinkronisasi, versi, health, observability)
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
function Api($method, $path, $body, $sess) {
  $h = @{ "Content-Type" = "application/json" }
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

Write-Host "`n== Health ==" -ForegroundColor Cyan
$s = NewSess ""
$r = Api "GET" "/api/health" $null $s
$h = (Body $r) | ConvertFrom-Json
Check "health ok" ((Status $r) -eq 200 -and $h.status -eq "ok") (Body $r)
Check "driver terbaca" ($h.driver -eq "sqlite") "actual=$($h.driver)"
Check "stempel waktu server ada" ([bool]$h.serverTime) (Body $r)

$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$r = Api "POST" "/api/auth/register" @{ email = "s4-$stamp@nuvora.id"; password = "Rahasia123"; fullName = "E2E Stage4" } $s
Check "registrasi" ((Status $r) -eq 201) (Body $r)
$s = NewSess (Token $r)
Api "POST" "/api/auth/onboarding" @{ goal = $null } $s | Out-Null
$r = Api "POST" "/api/accounts" @{ name = "Dompet S4"; type = "cash"; openingBalance = "1000000"; institution = $null; note = $null } $s
$acc = ((Body $r) | ConvertFrom-Json).account.id
Check "buat akun" ((Status $r) -eq 201 -and $acc) (Body $r)

Write-Host "`n== Versi & konflik ==" -ForegroundColor Cyan
$r = Api "POST" "/api/transactions" @{ type = "expense"; amount = "25000"; description = "Kopi versi"; accountId = $acc; categoryId = $null; occurredAt = "2026-10-01T12:00:00+07:00"; paymentMethod = $null; note = $null; status = "completed" } $s
$txId = ((Body $r) | ConvertFrom-Json).transaction.id
$ver = ((Body $r) | ConvertFrom-Json).transaction.version
Check "transaksi memiliki versi" ($ver -eq 1) "actual=$ver"

$r = Api "PATCH" "/api/transactions/$txId" @{ amount = "30000"; expectedVersion = 99 } $s
$conflict = (Body $r) | ConvertFrom-Json
Check "versi usang ditolak 409" ((Status $r) -eq 409 -and $conflict.conflict -eq $true) (Body $r)
Check "respons memuat salinan server" ([bool]$conflict.server) (Body $r)

$r = Api "PATCH" "/api/transactions/$txId" @{ amount = "30000"; expectedVersion = $ver } $s
$updated = ((Body $r) | ConvertFrom-Json).transaction
Check "pembaruan dengan versi benar" ((Status $r) -eq 200 -and $updated.amount -eq 30000) (Body $r)
Check "versi bertambah" ($updated.version -eq 2) "actual=$($updated.version)"

Write-Host "`n== Antrean sinkronisasi ==" -ForegroundColor Cyan
$clientId = "sync-$stamp"
$op = @{
  operations = @(@{
    kind = "transaction.create"; clientId = $clientId
    payload = @{
      type = "expense"; amount = "45000"; description = "Transaksi offline"; accountId = $acc
      categoryId = $null; occurredAt = "2026-10-02T12:00:00+07:00"
      paymentMethod = $null; note = $null; status = "completed"
    }
  })
}
$r = Api "POST" "/api/sync" $op $s
$sync = (Body $r) | ConvertFrom-Json
Check "operasi tersinkronisasi" ((Status $r) -eq 200 -and $sync.results[0].status -eq "synced") (Body $r)
$syncedId = $sync.results[0].id

$r = Api "POST" "/api/sync" $op $s
$sync2 = (Body $r) | ConvertFrom-Json
Check "pengiriman ulang idempoten" ($sync2.results[0].status -eq "cached" -and $sync2.results[0].id -eq $syncedId) (Body $r)

$r = Api "GET" "/api/sync/operations" $null $s
$ops = ((Body $r) | ConvertFrom-Json).operations
Check "operasi tercatat" (($ops | Where-Object { $_.clientId -eq $clientId }).status -eq "synced") (Body $r)

$r = Api "POST" "/api/sync" @{ operations = @(@{ kind = "transaction.create"; clientId = "dup-$stamp"; payload = @{ type = "expense"; amount = "45000"; description = "Transaksi offline"; accountId = $acc; categoryId = $null; occurredAt = "2026-10-02T12:00:00+07:00"; paymentMethod = $null; note = $null; status = "completed" } }) } $s
$dup = (Body $r) | ConvertFrom-Json
Check "duplikat terdeteksi sebagai konflik" ($dup.results[0].status -eq "conflict") (Body $r)

Write-Host "`n== Observability ==" -ForegroundColor Cyan
$r = Api "POST" "/api/client-errors" @{ kind = "test_event"; message = "Simulasi error tanpa data finansial 1234567" } $s
Check "laporan error diterima" ((Status $r) -eq 200) (Body $r)

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "TOTAL: $($script:pass) lulus, $($script:fail) gagal" -ForegroundColor $(if ($script:fail -eq 0) { "Green" } else { "Red" })
if ($script:fail -gt 0) { exit 1 }
