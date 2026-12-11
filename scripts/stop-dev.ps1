$conns = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
foreach ($c in $conns) {
  Write-Host "Stopping PID $($c.OwningProcess)"
  Stop-Process -Id $c.OwningProcess -Force
}
