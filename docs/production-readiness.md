# NUVORA — Kesiapan Produksi (Otomasi)

## CI/CD

`.github/workflows/ci.yml` menjalankan pada push/PR:

1. **Quality**: `npm ci` → `npm run typecheck` → `npm test` → `npm run build`
   → `npm audit --omit=dev --audit-level=critical`.
2. **SAST**: CodeQL untuk `javascript-typescript`.
3. **DAST**: OWASP ZAP baseline terhadap aplikasi yang dijalankan dalam mode
   SQLite (`NUVORA_DB_DRIVER=sqlite`); laporan HTML di-upload sebagai artifact.

`.github/dependabot.yml` memperbarui dependency npm dan GitHub Actions tiap minggu.

### Catatan audit dependency

`npm audit fix` sudah menyelesaikan kerentanan `@supabase/auth-js` dengan
mengunci `@supabase/supabase-js@2.80.0` (kompatibel Node 20; versi 2.120
membutuhkan Node 22 dan native WebSocket).

Temuan yang tersisa dan alasan penerimaannya:

| Paket | Severity | Penjelasan |
|---|---|---|
| `postcss` (via Next) | high | Hanya saat build CSS, bukan input use-controlled pada runtime. perbaikan butuh Next 16 (breaking). |
| `zod` < 4.6.6 | high | Masalah memori pada koleksi constrained berukuran besar. Semua payload NUVORA membatasi ukuran (CSV 2 MB, 1000 baris, pertanyaan AI 500 karakter). Migrasi Zod 4 breaking. |
| `vitest`, `tinypool`, `esbuild` | moderate/critical | Hanya tooling test/dev, tidak ikut ke produksi. |

CI memblokir hanya kerentanan **critical pada dependency produksi**.

## Cadangan terenkripsi

```powershell
$env:NUVORA_BACKUP_PASSPHRASE = "<frasa sandi kuat>"
npm run backup
node scripts\restore.mjs nuvora-<waktu>.db.enc
```

Format: `NUVORA1` + salt(16) + IV(12) + authTag(16) + ciphertext AES-256-GCM.
Kunci diturunkan dengan scrypt. Tanpa passphrase, backup **ditolak**.
Retensi 7 snapshot.

Uji otomatis:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\test-backup-restore.ps1
```

Skrip membuat cadangan terenkripsi, memulihkannya ke DB sementara, dan
membandingkan jumlah transaksi.

## Alerting

Atur `NUVORA_ALERT_WEBHOOK` (Slack/Discord incoming webhook). `/api/client-errors`
mengirim notifikasi ke webhook **hanya setelah** menyamarkan angka 4+ digit dan
membatasi panjang teks. Tanpa webhook, peristiwa tetap tersimpan di
`observability_events` (tidak ada data finansial).

Untuk produksi, tambahkan monitoring uptime mandiri yang melakukan ping ke
`/api/health` setiap 5 menit.

## Batasan build

Build Next.js menampilkan warning bahwa `@supabase/ssr` (via `@supabase/supabase-js@2.80`)
menggunakan `process.versions`/`process.version` yang tidak didukung Edge Runtime
pada middleware. Build tetap berhasil dan aplikasi berjalan di Node runtime.
Untuk deployment Vercel produksi, aktifkan **Node.js middleware**
(`experimental.nodeMiddleware` di `next.config.ts`) atau uji refresh sesi di
staging sebelum rilis. Ini tidak memengaruhi mode SQLite.

## Masih memerlukan pihak eksternal

- Tinjauan hukum UU PDP oleh konsultan.
- Audit penetrasi manual + retest.
- Supabase PITR (paket Pro) & rotasi kunci.
- Deploy bertahap 10% → 50% → 100% dengan rollback.
