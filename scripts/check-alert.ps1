$body = @{ kind = "test"; message = "Simulasi error nomor 1234567 harus disamarkan"; detail = $null } | ConvertTo-Json
$r = Invoke-WebRequest -Method POST -Uri "http://localhost:3000/api/client-errors" -Headers @{ "Content-Type" = "application/json" } -Body $body -TimeoutSec 60
Write-Host "status=$([int]$r.StatusCode) body=$($r.Content)"
if ($r.StatusCode -ne 200) { exit 1 }
