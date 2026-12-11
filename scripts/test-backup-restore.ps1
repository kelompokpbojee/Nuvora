$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

$env:NUVORA_DB_DRIVER = "sqlite"
$env:NUVORA_BACKUP_PASSPHRASE = "uji-restore-nuvora-v1"

Write-Host "== Buat cadangan terenkripsi ==" -ForegroundColor Cyan
node scripts\backup.mjs
if ($LASTEXITCODE -ne 0) { throw "Backup gagal" }

$backup = Get-ChildItem "backups" -Filter "nuvora-*.db.enc" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $backup) { throw "Tidak ada backup terenkripsi" }
Write-Host "Backup terbaru: $($backup.Name)" -ForegroundColor Green

$sourceCount = node -e "const D=require('better-sqlite3'); const d=new D('data/nuvora.db',{readonly:true}); console.log(d.prepare('select count(*) c from transactions').get().c); d.close();"

Write-Host "== Pulihkan ke database sementara ==" -ForegroundColor Cyan
$env:NUVORA_DB_PATH = "data\restore-test.db"
node scripts\restore.mjs $backup.Name
if ($LASTEXITCODE -ne 0) { throw "Restore gagal" }

$restoredCount = node -e "const D=require('better-sqlite3'); const d=new D('data/restore-test.db',{readonly:true}); console.log(d.prepare('select count(*) c from transactions').get().c); d.close();"
Write-Host "Transaksi sumber: $sourceCount | hasil restore: $restoredCount" -ForegroundColor Green
if ([int]$restoredCount -ne [int]$sourceCount) { throw "Jumlah transaksi tidak cocok" }

Remove-Item Env:NUVORA_DB_PATH
Remove-Item Env:NUVORA_BACKUP_PASSPHRASE
Remove-Item -Path "data\restore-test.db","data\restore-test.db-shm","data\restore-test.db-wal" -Force -ErrorAction SilentlyContinue
Write-Host "Uji pemulihan terenkripsi BERHASIL" -ForegroundColor Green
