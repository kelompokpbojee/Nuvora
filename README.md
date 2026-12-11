# NUVORA

**Uangmu, Kendalimu.** — Platform keuangan pribadi, pasar Indonesia.

Status: **MVP — Tahap 1–6 selesai. Layak staging/dogfooding; produksi publik menunggu item kepatuhan & operasional.**
Status integrasi eksternal: **belum ada integrasi pihak ketiga yang aktif.**

---

## Apa yang benar-benar berfungsi

| Fitur | Status | Bukti |
|---|---|---|
| Registrasi & login email/kata sandi | Berfungsi | Hash bcrypt, sesi cookie httpOnly, validasi Zod |
| Sesi aktif & pencabutan jarak jauh | Berfungsi | `/api/sessions`, tabel `sessions` |
| Onboarding (bisa dilewati) | Berfungsi | `/api/auth/onboarding` |
| Multi-akun (tunai, bank, e-wallet, tabungan, khusus) | Berfungsi | `/api/accounts`, arsip akun |
| Pencatatan pemasukan/pengeluaran | Berfungsi | `/api/transactions`, idempotensi, deteksi duplikat |
| Status transaksi (draf/menunggu/selesai/gagal/dibatalkan) | Berfungsi | Transisi tervalidasi + `transaction_status_history` |
| Transfer internal | Berfungsi | `/api/transfers`, tidak menambah income/expense |
| Pengembalian dana penuh/sebagian | Berfungsi | `/api/refunds`, validasi batas, idempotensi |
| Anggaran + peringatan 50/80/100% | Berfungsi | `/api/budgets`, hitung ulang otomatis |
| Rekonsiliasi + penyesuaian audit | Berfungsi | `/api/reconciliations` |
| Dasbor dari data database nyata | Berfungsi | `/api/dashboard`: saldo, arus kas, tren, kategori |
| Wawasan deterministik | Berfungsi | `/api/dashboard` + halaman Wawasan |
| Aturan kategori + koreksi pengguna | Berfungsi | `/api/rules`, saran saat membuat transaksi |
| Impor CSV (persetujuan, pratinjau, duplikat, pencabutan) | Berfungsi | `/api/imports`, halaman Impor |
| Transaksi berulang + eksekusi idempoten | Berfungsi | `/api/recurring`, halaman Berulang |
| Pencatatan offline + antrean sinkronisasi | Berfungsi | `src/lib/offline/queue.ts`, `/api/sync`, halaman Sinkronisasi |
| Deteksi & penyelesaian konflik versi | Berfungsi | `PATCH /api/transactions/[id]` dengan `expectedVersion` |
| Health check & pelaporan error aman | Berfungsi | `/api/health`, `/api/client-errors` |
| Cadangan & pemulihan SQLite | Berfungsi & teruji | `npm run backup`, `scripts/restore.mjs` |
| Target tabungan & kontribusi | Berfungsi | `/api/goals`, halaman Target Tabungan |
| Notifikasi cerdas + preferensi | Berfungsi | `/api/notifications/generate`, `/api/notifications/preferences` |
| NUVORA AI (opsional) + fallback | Berfungsi | `/api/ai/query`, `/api/ai/status`, halaman AI |
| Laporan CSV/PDF (7 jenis) | Berfungsi & teruji | `/api/reports`, halaman Wawasan |
| Rate limiting endpoint sensitif | Berfungsi | `src/lib/security/rate-limit.ts` |
| Ekspor data pribadi (JSON) | Berfungsi | `/api/export` |
| Pengajuan penghapusan akun (masa tunggu 30 hari) | Berfungsi | `/api/account-deletion` |
| Aritmetika uang eksak (integer Rupiah) | Berfungsi | 22 tes otomatis pada `src/lib/finance/engine.test.ts` |
| Tampilan loading / kosong / error | Berfungsi | Komponen `States.tsx` di semua layar data |
| Responsif seluler & desktop | Berfungsi | Bottom nav + side nav, Tailwind, target sentuh 44px |

### Belum tersedia (diberi label jelas di UI)

OAuth Google/Apple, pemulihan kata sandi via email, PIN & biometrik, OCR struk
(integrasi penyedia belum ada — pencatatan manual tetap tersedia), integrasi
bank/e-wallet, penjadwalan notifikasi otomatis via service worker, laporan
PDF/CSV, utang (V3), split bill (V3), investasi mikro (V5), langganan, dasbor
admin, dan PWA service worker penuh. Penyedia AI aktif hanya jika kunci API
diisi; tanpa itu tersedia wawasan deterministik.

Fitur-fitur ini **tidak ditampilkan seolah-olah berfungsi**. Lihat status di halaman Profil.

---

## Menjalankan secara lokal

```powershell
cd nuvora
npm install
npm run dev
```

Buka `http://localhost:3000`. Database SQLite dibuat otomatis di `data/nuvora.db`
dengan skema dari `src/lib/db/migrations/0001_init.sql`.

Variabel lingkungan opsional:

| Variabel | Default | Fungsi |
|---|---|---|
| `NUVORA_DB_DRIVER` | `sqlite` | `sqlite` (lokal) atau `supabase` (PostgreSQL + RLS) |
| `NUVORA_DB_PATH` | `./data/nuvora.db` | Lokasi file database lokal |
| `NEXT_PUBLIC_SUPABASE_URL` | — | URL project Supabase (mode supabase) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | — | Anon key (mode supabase) |
| `SUPABASE_SERVICE_ROLE_KEY` | — | Service-role key, **server-only** (mode supabase) |

### Mengaktifkan Supabase

1. Buat project Supabase.
2. Jalankan seluruh isi `supabase/migration.sql` di SQL Editor.
3. Salin `.env.example` menjadi `.env.local`, isi tiga variabel Supabase di atas.
4. Set `NUVORA_DB_DRIVER=supabase`.
5. Jalankan `npm run build` dan verifikasi alur register → akun → transaksi → dasbor.

Semua query berjalan melalui client user-scoped; RLS memaksa
`auth.uid() = user_id` di database. Operasi transfer, refund, dan rekonsiliasi
memakai fungsi `SECURITY DEFINER` yang memvalidasi kepemilikan di dalam database.
Service-role key tidak pernah dikirim ke browser.

### Perintah penting

```powershell
npm test          # 62 tes unit (keuangan, Tahap 3-6, antrean, rate limit)
npm run typecheck # TypeScript strict
npm run build     # build produksi Next.js
```

Pengujian rilis lengkap ada di `docs/testing.md`, checklist di
`docs/release-checklist.md`, dan otomasi produksi (CI, backup terenkripsi,
alerting) di `docs/production-readiness.md`.

Deploy ke Vercel: `docs/vercel-deployment.md` (via GitHub) atau
`docs/vercel-cli-deployment.md` (tanpa GitHub, langsung dari folder proyek).

Bahan kepatuhan (DRAFT, perlu tinjauan profesional):
`docs/privacy-policy.md`, `docs/data-inventory.md`,
`docs/penetration-test-scope.md`, dan ringkasannya di
`docs/compliance-handover.md`. Skrip tambahan: `scripts/security-test.ps1`,
`scripts/a11y-check.ps1`, `scripts/load-test.mjs`, `scripts/e2e-stage6.ps1`.

Untuk verifikasi end-to-end (dengan server berjalan di `:3000`):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\e2e-test.ps1
```

Skrip ini membuat dua pengguna uji, mencatat transaksi nyata, dan memverifikasi
32 invarian keuangan & isolasi pengguna.

Untuk mode Supabase (membutuhkan `.env.local`):

```powershell
node scripts\e2e-supabase.mjs
```

35 pemeriksaan mencakup RLS dan RPC atomik. Skrip membuat user uji lewat Admin
API agar tidak memakai kuota email, lalu menghapusnya setelah selesai.

Untuk Tahap 3 (mode SQLite):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\dev-sqlite.ps1
powershell -ExecutionPolicy Bypass -File scripts\e2e-stage3.ps1
```

20 pemeriksaan mencakup aturan, kategori otomatis, eksekusi berulang tanpa
duplikat, impor CSV, pencabutan izin, dan invarian saldo.

Tahap 4 (mode SQLite):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\e2e-stage4.ps1
powershell -ExecutionPolicy Bypass -File scripts\test-backup-restore.ps1
```

15 pemeriksaan sinkronisasi/konflik/observability; uji restore membandingkan
jumlah transaksi sumber dan hasil pemulihan.

**Jika memakai mode Supabase, jalankan juga**
`supabase/migration-stage3.sql`, `supabase/migration-stage4.sql`, dan
`supabase/migration-stage5.sql` di SQL Editor sebelum memakai fitur Tahap 3/4/5.

### Variabel AI (opsional, server-only)

```env
NUVORA_AI_API_KEY=<kunci penyedia>       # atau OPENAI_API_KEY
NUVORA_AI_BASE_URL=https://api.openai.com/v1
NUVORA_AI_MODEL=gpt-4o-mini
NUVORA_AI_MONTHLY_LIMIT=50
NUVORA_AI_COST_LIMIT=100000              # minor Rupiah (rupiah x 100)
```

Tanpa kunci, `/api/ai/query` tetap menjawab dengan wawasan deterministik dari
data pengguna. Kunci tidak pernah dikirim ke browser.

Jika pendaftaran dari UI menampilkan `email rate limit exceeded`, matikan
**Confirm email** di Supabase → Authentication → Providers → Email.

---

## Arsitektur

```
src/
  app/
    (app)/            # halaman terautentikasi (dasbor, transaksi, anggaran, ...)
    api/              # API route versi implisit (/api/...)
    login, register, onboarding
  components/         # UI reusable (Button, Field, States, Toast, Nav, ...)
  lib/
    auth/             # password (bcrypt), sesi (cookie + DB)
    db/
      client.ts       # koneksi SQLite + transaksi IMMEDIATE
      store.ts        # repository: semua query, ownership check, audit
      migrations/     # skema SQL idempoten
    finance/
      engine.ts       # LOGIKA KEUANGAN MURNI (integer, invarian, aturan)
      dates.ts        # batas Asia/Jakarta, bulan/minggu/tahun
    validators.ts     # skema Zod
    money.ts          # parse & format Rupiah
  types/domain.ts     # tipe domain bersama
```

### Prinsip integritas keuangan

1. Semua uang adalah `INTEGER` Rupiah. Tidak ada `float` di jalur keuangan.
2. Hanya transaksi `completed` yang memengaruhi saldo, laporan, dan anggaran.
3. Transfer internal memindahkan dana antar akun tanpa mengubah total gabungan.
4. Refund mengurangi pengeluaran efektif dan tidak pernah melebihi nominal asli.
5. Setiap perubahan penting ditulis ke `audit_logs` / `transaction_status_history`.
6. Operasi tulis kritis berjalan di dalam transaksi database `IMMEDIATE`.
7. Idempotensi: header `Idempotency-Key` dicegah diproses dua kali.
8. Setiap query memfilter `user_id` dari sesi yang tervalidasi (setara RLS).

---

## Persiapan Supabase (tahap berikutnya)

Lapisan `store.ts` sengaja dipisahkan dari `engine.ts`. Untuk migrasi ke Supabase:

1. Jalankan skema PostgreSQL di `docs/postgres-migration.md`.
2. Aktifkan RLS pada semua tabel user-owned dengan policy
   `auth.uid() = user_id`.
3. Ganti implementasi `client.ts`/`store.ts` dengan Supabase client.
4. Simpan service-role key **hanya** di server; jangan pernah kirim ke browser.

Tidak ada kredensial produksi yang disertakan dalam repositori ini.

---

## Keamanan

- Kata sandi: bcrypt cost 12; tidak pernah disimpan plaintext.
- Sesi: token acak 256-bit, hanya hash SHA-256 yang disimpan di DB, cookie httpOnly + SameSite=Lax + Secure di produksi.
- Tidak ada data biometrik mentah, PIN bank, atau OTP yang disimpan.
- Error response tidak menampilkan stack trace.
- Analitik tidak mengirim nominal/deskripsi transaksi ke pihak ketiga (belum ada analitik eksternal).
- Tinjauan hukum profesional diperlukan sebelum peluncuran komersial (UU PDP No. 27/2022).

---

## Cadangan & pemulihan

```powershell
npm run backup                              # -> backups/nuvora-<waktu>.db (retensi 7)
node scripts\restore.mjs nuvora-<waktu>.db  # pulihkan ke data/nuvora.db
```

Backup memakai online backup API `better-sqlite3`, konsisten meski server
berjalan (WAL). Uji otomatis:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\test-backup-restore.ps1
```

Untuk produksi, gunakan backup terenkripsi terjadwal dengan retensi dan uji
pemulihan berkala. **Backup belum dianggap terverifikasi sebelum proses
restore diuji.**

---

## Batasan diketahui

- Autentikasi belum mendukung OAuth, reset password email, PIN, atau biometrik.
- Database lokal SQLite belum memiliki RLS database-native; isolasi dilakukan
  melalui filter `user_id` pada setiap query di `store.ts`.
- Sinkronisasi offline dan penyelesaian konflik belum diimplementasikan.
- Ekspor hanya JSON (CSV/PDF menyusul).
- Tidak ada pengujian beban/konkurensi tingkat produksi yang dijalankan di sini
  selain transaksi database `IMMEDIATE` dan tes unit invarian.

---

## Lisensi

Kode sumber diserahkan untuk penggunaan proyek NUVORA.
