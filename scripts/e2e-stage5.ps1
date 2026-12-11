# NUVORA — E2E Tahap 5 (target tabungan, notifikasi cerdas, AI fallback)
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

$stamp = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
$now = Get-Date
$y = $now.Year
$m = $now.Month.ToString("00")
$lastDay = [DateTime]::DaysInMonth($now.Year, $now.Month).ToString("00")
$startDate = "$y-$m-01"
$endDate = "$y-$m-$lastDay"
$txDate = "$y-$m-05T12:00:00+07:00"
$goalDate = $now.AddDays(20).ToString("yyyy-MM-dd")
$s = NewSess ""
$r = Api "POST" "/api/auth/register" @{ email = "s5-$stamp@nuvora.id"; password = "Rahasia123"; fullName = "E2E Stage5" } $s
Check "registrasi" ((Status $r) -eq 201) (Body $r)
$s = NewSess (Token $r)
Api "POST" "/api/auth/onboarding" @{ goal = $null } $s | Out-Null
$r = Api "POST" "/api/accounts" @{ name = "Dompet S5"; type = "cash"; openingBalance = "1000000"; institution = $null; note = $null } $s
$acc = ((Body $r) | ConvertFrom-Json).account.id
Check "buat akun" ((Status $r) -eq 201 -and $acc) (Body $r)

Write-Host "`n== Target tabungan ==" -ForegroundColor Cyan
$r = Api "POST" "/api/goals" @{ name = "Dana darurat"; targetAmount = "1000000"; targetDate = $goalDate } $s
$goalId = ((Body $r) | ConvertFrom-Json).goal.id
Check "target dibuat" ((Status $r) -eq 201 -and $goalId) (Body $r)

Api "POST" "/api/goals/$goalId/contributions" @{ amount = "400000"; note = "Setoran manual"; kind = "tracked" } $s | Out-Null
Api "POST" "/api/goals/$goalId/contributions" @{ amount = "100000"; note = "Transfer bank"; kind = "verified_transfer" } $s | Out-Null
$r = Api "GET" "/api/goals" $null $s
$g = ((Body $r) | ConvertFrom-Json).goals | Where-Object { $_.id -eq $goalId }
Check "progres = 500.000" ($g.progress.saved -eq 500000) "actual=$($g.progress.saved)"
Check "terverifikasi = 100.000" ($g.progress.verified -eq 100000) "actual=$($g.progress.verified)"
Check "hanya dilacak = 400.000" ($g.progress.trackedOnly -eq 400000) "actual=$($g.progress.trackedOnly)"
Check "persentase = 50" ($g.progress.percent -eq 50) "actual=$($g.progress.percent)"

Write-Host "`n== Anggaran & notifikasi ==" -ForegroundColor Cyan
Api "POST" "/api/budgets" @{ name = "Makan"; amount = "1000000"; period = "monthly"; startDate = $startDate; endDate = $endDate; categoryId = $null; alert50 = $true; alert80 = $true; alert100 = $true } $s | Out-Null
Api "POST" "/api/transactions" @{ type = "expense"; amount = "850000"; description = "Belanja bulanan"; accountId = $acc; categoryId = $null; occurredAt = $txDate; paymentMethod = $null; note = $null; status = "completed" } $s | Out-Null

$r = Api "PATCH" "/api/notifications/preferences" @{ budgetAlerts = $true; savingReminder = $true; quietStart = $null; quietEnd = $null } $s
Check "preferensi disimpan" ((Status $r) -eq 200) (Body $r)

$r = Api "POST" "/api/notifications/generate" $null $s
$gen = (Body $r) | ConvertFrom-Json
Check "notifikasi dibuat" ((Status $r) -eq 200 -and $gen.created -ge 2) (Body $r)

$r = Api "POST" "/api/notifications/generate" $null $s
$gen2 = (Body $r) | ConvertFrom-Json
Check "duplikat tidak dibuat ulang" ($gen2.created -eq 0 -and $gen2.skipped -ge 2) (Body $r)

$r = Api "GET" "/api/notifications" $null $s
$notes = ((Body $r) | ConvertFrom-Json).notifications
Check "daftar notifikasi tersedia" (($notes | Measure-Object).Count -ge 2) (Body $r)

Write-Host "`n== NUVORA AI (fallback) ==" -ForegroundColor Cyan
$r = Api "GET" "/api/ai/status" $null $s
$st = (Body $r) | ConvertFrom-Json
Check "status AI terbaca" ((Status $r) -eq 200 -and ($st.status -eq "Integrasi Diperlukan" -or $st.status -eq "Tersedia")) (Body $r)
Check "kunci API tidak terekspos" (-not (Body $r).Contains("sk-")) (Body $r)

$r = Api "POST" "/api/ai/query" @{ question = "Berapa pengeluaran saya bulan ini?" } $s
$ai = (Body $r) | ConvertFrom-Json
Check "jawaban diterima" ((Status $r) -eq 200 -and [bool]$ai.answer) (Body $r)
Check "menyertakan dasar perhitungan" ([bool]$ai.basis) (Body $r)
Check "menggunakan angka nyata (850.000)" ($ai.answer -match "850.000") (Body $r)
Check "tidak menjanjikan imbal hasil" (-not ($ai.answer -match "imbal hasil")) (Body $r)

$r = Api "POST" "/api/ai/query" @{ question = "Apakah anggaran saya masih aman?" } $s
$ai2 = (Body $r) | ConvertFrom-Json
Check "jawaban anggaran memakai data" ([bool]$ai2.answer -and $ai2.answer -match "anggaran") (Body $r)

$r = Api "GET" "/api/ai/status" $null $s
$st2 = (Body $r) | ConvertFrom-Json
Check "fallback tidak menambah kuota AI" ($st2.usage.requests -eq 0) (Body $r)

Write-Host "`n== Arsip target ==" -ForegroundColor Cyan
$r = Api "DELETE" "/api/goals/$goalId" $null $s
Check "target diarsipkan" ((Status $r) -eq 200) (Body $r)
$r = Api "GET" "/api/goals" $null $s
Check "target arsip tidak muncul" ((((Body $r) | ConvertFrom-Json).goals | Where-Object { $_.id -eq $goalId }) -eq $null) (Body $r)

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "TOTAL: $($script:pass) lulus, $($script:fail) gagal" -ForegroundColor $(if ($script:fail -eq 0) { "Green" } else { "Red" })
if ($script:fail -gt 0) { exit 1 }
