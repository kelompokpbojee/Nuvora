# NUVORA — Panduan Pengujian (Tahap 6)

Semua perintah dijalankan dari folder `nuvora/`.

## Unit

```powershell
npm test
```

62 tes: invarian keuangan, aturan, CSV, tanggal berulang, target tabungan,
notifikasi, antrean offline, rate limiting, dan PDF/CSV.

## E2E API (mode SQLite)

Jalankan server SQLite dulu:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\dev-sqlite.ps1
```

Lalu:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\e2e-test.ps1
powershell -ExecutionPolicy Bypass -File scripts\e2e-stage3.ps1
powershell -ExecutionPolicy Bypass -File scripts\e2e-stage4.ps1
powershell -ExecutionPolicy Bypass -File scripts\e2e-stage5.ps1
powershell -ExecutionPolicy Bypass -File scripts\e2e-stage6.ps1
```

Jumlah pemeriksaan: 32 + 20 + 15 + 21 + 18 = **106**.

## E2E Supabase

```powershell
# Setelah .env.local terisi dan 4 migrasi dijalankan
npm run dev
node scripts\e2e-supabase.mjs
node scripts\e2e-supabase-stage3-5.mjs
```

58 pemeriksaan: 35 inti (RLS & RPC atomik) + 23 untuk Tahap 3–6 (aturan,
berulang, impor CSV, sinkronisasi, target, notifikasi, AI, laporan).

Sebelum menjalankan, pastikan keempat file SQL di `supabase/` sudah dijalankan
di SQL Editor. Cek cepat: `node scripts\probe-supabase.mjs`.

## Keamanan, aksesibilitas, beban

```powershell
powershell -ExecutionPolicy Bypass -File scripts\security-test.ps1
powershell -ExecutionPolicy Bypass -File scripts\a11y-check.ps1
node scripts\load-test.mjs
```

Aksesibilitas saat ini berupa pemeriksaan statis; lakukan audit Lighthouse/axe
manual di staging sebelum rilis publik.

## Cadangan & pemulihan

```powershell
npm run backup
powershell -ExecutionPolicy Bypass -File scripts\test-backup-restore.ps1
```

## Kriteria lulus

- Tidak ada tes gagal.
- E2E tidak menemukan regresi invarian saldo.
- Uji keamanan: akses lintas pengguna selalu ditolak.
- Uji beban ringan: 0 kegagalan, p95 < 5000 ms pada lingkungan pengujian.
- Uji restore: jumlah transaksi sumber sama dengan hasil restore.
