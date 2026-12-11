# NUVORA — E2E Tahap 6 (laporan CSV/PDF)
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

$anon = NewSess ""
$r = Api "GET" "/api/reports?kind=monthly" $null $anon
Check "laporan tanpa sesi ditolak" ((Status $r) -eq 401) "status=$(Status $r)"

$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$s = NewSess ""
$r = Api "POST" "/api/auth/register" @{ email = "s6-$stamp@nuvora.id"; password = "Rahasia123"; fullName = "E2E Stage6" } $s
$s = NewSess (Token $r)
Api "POST" "/api/auth/onboarding" @{ goal = $null } $s | Out-Null
$r = Api "POST" "/api/accounts" @{ name = "Dompet S6"; type = "cash"; openingBalance = "2000000"; institution = $null; note = $null } $s
$acc = ((Body $r) | ConvertFrom-Json).account.id
$now = Get-Date
$txDate = "$($now.Year)-$($now.Month.ToString('00'))-05T12:00:00+07:00"
Api "POST" "/api/transactions" @{ type = "income"; amount = "3000000"; description = "Gaji"; accountId = $acc; categoryId = $null; occurredAt = $txDate; paymentMethod = $null; note = $null; status = "completed" } $s | Out-Null
Api "POST" "/api/transactions" @{ type = "expense"; amount = "750000"; description = "Belanja"; accountId = $acc; categoryId = $null; occurredAt = $txDate; paymentMethod = $null; note = $null; status = "completed" } $s | Out-Null

Write-Host "`n== CSV ==" -ForegroundColor Cyan
$r = Api "GET" "/api/reports?kind=monthly&format=csv" $null $s
$csv = Body $r
Check "CSV 200" ((Status $r) -eq 200) "status=$(Status $r)"
Check "CSV memuat mata uang" ($csv -match "Mata uang: IDR") ""
Check "CSV memuat waktu pembuatan" ($csv -match "Dibuat: 20") ""
Check "CSV memuat angka nyata" ($csv -match "3000000" -and $csv -match "750000") ""
Check "header cache aman" ($r.Headers["Cache-Control"] -match "no-store") ""

Write-Host "`n== PDF ==" -ForegroundColor Cyan
$r = Api "GET" "/api/reports?kind=monthly&format=pdf" $null $s
$bytes = $r.Content
$pdfText = [System.Text.Encoding]::GetEncoding("ISO-8859-1").GetString($bytes)
Check "PDF 200" ((Status $r) -eq 200) "status=$(Status $r)"
Check "content-type PDF" ($r.Headers["Content-Type"] -match "application/pdf") ""
Check "file diawali %PDF" ($pdfText.StartsWith("%PDF-1.4")) ""
Check "PDF memiliki xref & EOF" ($pdfText -match "xref" -and $pdfText -match "%%EOF") ""

Write-Host "`n== Semua jenis laporan ==" -ForegroundColor Cyan
foreach ($kind in @("monthly","annual","category","account","budget","recurring","savings")) {
  $r = Api "GET" "/api/reports?kind=$kind&format=csv" $null $s
  Check "laporan $kind" ((Status $r) -eq 200) "status=$(Status $r) $(Body $r)"
}

Write-Host "`n== Jejak audit ==" -ForegroundColor Cyan
$r = Api "GET" "/api/audit" $null $s
Check "pembuatan laporan tercatat" ((Body $r) -match "Laporan monthly") (Body $r)

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "TOTAL: $($script:pass) lulus, $($script:fail) gagal" -ForegroundColor $(if ($script:fail -eq 0) { "Green" } else { "Red" })
if ($script:fail -gt 0) { exit 1 }
