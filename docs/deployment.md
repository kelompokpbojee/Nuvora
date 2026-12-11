# NUVORA — Deployment & Lingkungan (Tahap 6)

## Matriks lingkungan

| Lingkungan | Database | Kredensial | Data produksi |
|---|---|---|---|
| Development | SQLite lokal `data/nuvora.db` | Lokal | Dilarang |
| Staging | Supabase staging | Khusus staging | Hanya anonimisasi + otorisasi |
| Production | Supabase production | Secret manager | Ya, kontrol ketat |

`NUVORA_DB_DRIVER=supabase` hanya boleh di staging/produksi. Service-role key
**tidak pernah** boleh diawali `NEXT_PUBLIC_`.

## Pra-rilis (wajib)

1. `npm run typecheck`
2. `npm test` (62 tes unit)
3. E2E SQLite: `e2e-test.ps1`, `e2e-stage3.ps1`, `e2e-stage4.ps1`, `e2e-stage5.ps1`, `e2e-stage6.ps1`
4. `scripts/security-test.ps1`
5. `scripts/a11y-check.ps1`
6. `scripts/load-test.mjs`
7. `scripts/test-backup-restore.ps1`
8. `npm run build`

Semua harus lulus sebelum deploy.

## Migrasi database

Urutan Supabase SQL Editor:
1. `supabase/migration.sql`
2. `supabase/migration-stage3.sql`
3. `supabase/migration-stage4.sql`
4. `supabase/migration-stage5.sql`

Pastikan RLS aktif pada semua tabel user-owned. Uji isolasi lintas pengguna
memakai `scripts/security-test.ps1`.

## Deploy bertahap

1. Deploy ke staging dengan kredensial staging.
2. Jalankan smoke test: daftar → onboarding → akun → transaksi → dasbor → laporan.
3. Pantau `/api/health` dan log error selama minimal 30 menit.
4. Deploy produksi dengan traffic 10% → 50% → 100% (jika platform mendukung).
5. Pantau error rate, latensi, dan log audit setelah setiap kenaikan.

## Rollback

- Simpan artefak build sebelumnya dan hash commit.
- Kembalikan environment variable ke versi sebelumnya.
- Jika migrasi bermasalah: jalankan SQL rollback (down migration) yang disiapkan
  per rilis, atau kembalikan ke backup database yang sudah diuji restore-nya.
- **Jangan** memulihkan cadangan yang belum pernah diuji restore.

## Cadangan

`npm run backup` menghasilkan `backups/nuvora-<waktu>.db` dengan retensi 7.
Pemulihan: `node scripts/restore.mjs nuvora-<waktu>.db`. Uji:
`powershell -File scripts/test-backup-restore.ps1`.

Untuk Supabase produksi: aktifkan PITR jika tersedia, enkripsi cadangan, dan
jadwalkan uji restore.

## Observability

- `/api/health` — status, driver, waktu server (tanpa data finansial).
- `/api/client-errors` — error browser yang disanitasi (nomor besar disamarkan).
- `audit_logs` — perubahan keuangan dan aksi sensitif.
- `observability_events` — peristiwa aplikasi tanpa data keuangan.
- Alerting terpusat dan pelacakan Core Web Vitals belum diimplementasikan;
  langkah ini tercatat sebagai utang teknis.

## Insiden

1. Hentikan deploy berikutnya.
2. Identifikasi dari log audit/error.
3. Rollback ke artefak terakhir yang sehat.
4. Verifikasi integritas saldo dengan E2E invarian.
5. Dokumentasikan akar masalah dan tindakan pencegahan.
