# NUVORA — Pengujian keamanan dasar (Tahap 6)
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
  $a = @{ Method = $method; Uri = "$base$path"; Headers = $h; TimeoutSec = 60 }
  if ($null -ne $sess) { $a["WebSession"] = $sess }
  if ($null -ne $body) { $a["Body"] = ($body | ConvertTo-Json -Depth 10) }
  try { return Invoke-WebRequest @a }
  catch [System.Net.WebException] { return $_.Exception.Response }
}
function Status($r) { return [int]$r.StatusCode }
function Body($r) {
  if ($r -is [System.Net.HttpWebResponse]) { $rd = New-Object System.IO.StreamReader($r.GetResponseStream()); return $rd.ReadToEnd() }
  return $r.Content
}

Write-Host "`n== Otorisasi ==" -ForegroundColor Cyan
$anon = NewSess ""
foreach ($path in @("/api/dashboard", "/api/accounts", "/api/transactions", "/api/goals", "/api/reports?kind=monthly")) {
  $r = Api "GET" $path $null $anon
  Check "anon ditolak: $path" ((Status $r) -eq 401) "status=$(Status $r)"
}

$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$s1 = NewSess ""
$r = Api "POST" "/api/auth/register" @{ email = "sec1-$stamp@nuvora.id"; password = "Rahasia123"; fullName = "User Satu" } $s1
$s1 = NewSess (Token $r)
Api "POST" "/api/auth/onboarding" @{ goal = $null } $s1 | Out-Null
$r = Api "POST" "/api/accounts" @{ name = "Akun Satu"; type = "cash"; openingBalance = "1000000"; institution = $null; note = $null } $s1
$acc = ((Body $r) | ConvertFrom-Json).account.id
$r = Api "POST" "/api/transactions" @{ type = "expense"; amount = "50000"; description = "Rahasia pribadi"; accountId = $acc; categoryId = $null; occurredAt = "2026-10-01T12:00:00+07:00"; paymentMethod = $null; note = $null; status = "completed" } $s1
$tx = ((Body $r) | ConvertFrom-Json).transaction.id
Check "transaksi dibuat" ((Status $r) -eq 201) (Body $r)

$s2 = NewSess ""
$r = Api "POST" "/api/auth/register" @{ email = "sec2-$stamp@nuvora.id"; password = "Rahasia123"; fullName = "User Dua" } $s2
$s2 = NewSess (Token $r)
$r = Api "GET" "/api/transactions/$tx" $null $s2
Check "akses baca lintas user ditolak" ((Status $r) -eq 404) "status=$(Status $r)"
$r = Api "PATCH" "/api/transactions/$tx" @{ amount = "999999999"; expectedVersion = 1 } $s2
Check "akses ubah lintas user ditolak" ((Status $r) -eq 404) "status=$(Status $r)"
$r = Api "GET" "/api/dashboard" $null $s2
Check "dasbor user lain tidak memuat transaksi pribadi" (-not (Body $r).Contains("Rahasia pribadi")) (Body $r)

Write-Host "`n== Rate limiting ==" -ForegroundColor Cyan
$limited = $false
for ($i = 0; $i -lt 7; $i++) {
  $r = Api "POST" "/api/auth/login" @{ email = "sec1-$stamp@nuvora.id"; password = "Salah123" } $anon
  if ((Status $r) -eq 429) { $limited = $true; break }
}
Check "login berulang dibatasi (429)" ($limited) "status terakhir=$(Status $r)"

Write-Host "`n== Kebocoran informasi ==" -ForegroundColor Cyan
$r = Api "GET" "/api/health" $null $anon
$h = Body $r
Check "health tidak membocorkan kunci" (-not ($h -match "service_role|sb_secret|sk-")) $h
$r = Api "GET" "/api/ai/status" $null $s1
Check "status AI tidak membocorkan kunci" (-not ((Body $r) -match "sk-|sb_secret")) (Body $r)
$r = Api "GET" "/api/transactions/not-a-uuid" $null $s1
$b = Body $r
Check "error tidak menampilkan stack trace" (-not ($b -match "SqliteError|\s+at\s+.*:\d+:\d+")) $b

Write-Host "`n== Header laporan ==" -ForegroundColor Cyan
$r = Api "GET" "/api/reports?kind=monthly&format=csv" $null $s1
Check "laporan diakses pengguna sah" ((Status $r) -eq 200) "status=$(Status $r)"
Check "cache pribadi/no-store" ($r.Headers["Cache-Control"] -match "no-store") (($r.Headers["Cache-Control"] | Out-String))
Check "nosniff aktif" ($r.Headers["X-Content-Type-Options"] -eq "nosniff") (($r.Headers["X-Content-Type-Options"] | Out-String))

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "TOTAL: $($script:pass) lulus, $($script:fail) gagal" -ForegroundColor $(if ($script:fail -eq 0) { "Green" } else { "Red" })
if ($script:fail -gt 0) { exit 1 }
