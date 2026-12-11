# NUVORA — Laporan Tahap 1–6 (Rilis)

Tanggal: 9 Desember 2026
Lingkup: Tahap 1 (Fondasi) + Tahap 2 (Mesin Keuangan Inti) + Tahap 3
(Otomatisasi) + Tahap 4 (Keandalan) + Tahap 5 (Kecerdasan) + Tahap 6
(Rilis: laporan, pengujian keamanan/beban/aksesibilitas, dokumentasi).

---

## 1. Pekerjaan yang telah selesai

### Jalur Supabase (disiapkan, belum diaktifkan — menunggu kredensial)
- `NUVORA_DB_DRIVER` untuk memilih `sqlite` (default) atau `supabase`.
- `supabase/migration.sql`: seluruh tabel, RLS pada semua tabel user-owned,
  trigger bootstrap profil/kategori saat signup, fungsi saldo deterministik,
  serta RPC atomik `nuvora_create_transfer`, `nuvora_create_refund`, dan
  `nuvora_create_reconciliation`.
- Client Supabase user-scoped (`@supabase/ssr`) dan admin server-only.
- `supabase-store.ts` mengimplementasikan seluruh repository; dispatcher
  `store.ts` membuat semua pemanggilan repository async dan memilih driver
  saat runtime.
- Autentikasi driver-aware: Supabase Auth (`signUp`/`signInWithPassword`) atau
  sesi lokal; middleware refresh cookie Supabase.
- Mode SQLite tetap menjadi default dan terverifikasi tidak berubah.
- **Mode Supabase sudah diverifikasi penuh** dengan kredensial project sungguhan
  setelah `migration-stage3/4/5.sql` dijalankan: `node scripts/e2e-supabase.mjs`
  → **35 pemeriksaan** + `node scripts/e2e-supabase-stage3-5.mjs` → **23 pemeriksaan**
  = 58 pemeriksaan lulus, mencakup login,
  onboarding, akun, transaksi, saldo eksak, transfer (RPC), refund (RPC),
  anggaran, rekonsiliasi (RPC), idempotensi, duplikat, **RLS lintas pengguna**,
  dan ekspor data. User uji dihapus otomatis setelah pengujian.
- Bug Supabase yang ditemukan & diperbaiki: adapter preferensi notifikasi
  mengirim field camelCase ke kolom snake_case (`budgetAlerts` → `budget_alerts`).
- **Alur UI browser terverifikasi**: daftar → onboarding → dasbor → buat akun →
  catat pengeluaran → transaksi muncul ("Kopi di kedai −Rp75.000"). Pendaftaran
  lewat UI berhasil setelah *Confirm email* dimatikan di Supabase →
  Authentication → Providers → Email. User uji sudah dibersihkan.
- Perbaikan yang ditemukan saat verifikasi: ID berprefix (`acc_...`) ditolak
  kolom `uuid` PostgreSQL — jalur Supabase kini memakai UUID murni.

### Tahap 3 — Otomatisasi
- Migrasi `0002_stage3.sql` (SQLite) dan `supabase/migration-stage3.sql`:
  `category_rules`, `import_batches`, `import_rows` + RLS.
- Mesin aturan dapat dikonfigurasi, diurutkan berdasarkan prioritas, memiliki
  alasan yang dapat dijelaskan, dan dapat dinonaktifkan/dihapus. Saran otomatis
  dipakai saat membuat transaksi tanpa kategori. Koreksi kategori pada transaksi
  dapat membuat aturan `user_correction`.
- Deteksi pola berulang dan pengeluaran tidak biasa (deterministik, dengan
  perlindungan data tidak cukup).
- Impor CSV: header Indonesia, field berkoma, persetujuan eksplisit,
  pratinjau, deteksi duplikat, riwayat batch, commit idempoten, pencabutan izin.
- Transaksi berulang harian/mingguan/bulanan/tahunan dengan penanganan akhir
  bulan & tahun kabisat, jeda/lanjut/batalkan, tanggal akhir, log eksekusi, dan
  idempotensi per `(jadwal, tanggal)`.
- Layar: Aturan Kategori, Impor Transaksi, Transaksi Berulang; tautan dari
  Pengaturan dan Akun.

### Tahap 4 — Keandalan
- Migrasi `0004_stage4.sql` (SQLite) dan `supabase/migration-stage4.sql`:
  kolom `version` pada transaksi, `sync_operations`, `observability_events`.
  Penambahan kolom di SQLite dijaga idempoten oleh pengecekan `PRAGMA table_info`.
- Antrean offline di localStorage: status Tersimpan Secara Lokal, Menunggu
  Sinkronisasi, Tersinkronisasi, Sinkronisasi Gagal, Konflik. Tidak menyimpan
  nominal/deskripsi sensitif secara permanen di server.
- `/api/sync` memutar ulang operasi dengan idempotensi berbasis `clientId`,
  deteksi duplikat, dan pemeriksaan versi. `/api/sync/operations` mencatat hasil.
- Konflik versi: `PATCH /api/transactions/[id]` dengan `expectedVersion`
  menghasilkan 409 + salinan server; UI menyediakan "Gunakan versi server" atau
  "Timpa dengan versi lokal" + retry dengan versi terbaru.
- `/api/health` (status, driver, waktu server) dan `/api/client-errors`
  (pesan error sanitized, tanpa data keuangan). Halaman Sinkronisasi menampilkan
  antrean, status jaringan, dan resolusi konflik. Banner status muncul di layout.
- Cadangan SQLite dengan online backup API + retensi 7 (`npm run backup`) dan
  pemulihan eksplisit (`scripts/restore.mjs`). Uji pemulihan membandingkan jumlah
  transaksi sumber dan hasil restore.

### Tahap 5 — Kecerdasan
- `0006_stage5.sql` (SQLite) dan `supabase/migration-stage5.sql`: perluasan
  preferensi notifikasi, `ai_usage`, `ai_requests` + RLS.
- Target tabungan: nominal, tanggal target, kontribusi, progres, edit/arsip.
  Kontribusi `tracked` dan `verified_transfer` ditampilkan terpisah; tidak ada
  transfer nyata yang dijalankan otomatis.
- Notifikasi deterministik: ambang anggaran 50/80/100, jatuh tempo berulang,
  pengeluaran tidak biasa, ringkasan mingguan, pengingat menabung, status
  sinkronisasi. Kunci dedupe stabil, jam tenang, preferensi per jenis & frekuensi.
- NUVORA AI opsional: kunci hanya di server, batas 50 permintaan/bulan dan
  plafon biaya, timeout 12 detik, ringkasan fakta tanpa deskripsi transaksi,
  prompt melarang mengarang data/menjanjikan imbal hasil/mengeksekusi transaksi.
  Tanpa kunci atau saat error/over quota, jawaban fallback deterministik dari
  data aktual pengguna.
- Layar: Target Tabungan, preferensi pada halaman Notifikasi, NUVORA AI; tautan
  dari Wawasan.

### Tahap 6 — Rilis
- `/api/reports`: 7 jenis laporan (bulanan, tahunan, kategori, akun, anggaran,
  berulang, tabungan) dalam CSV & PDF. PDF ditulis dengan writer minimal
  tanpa dependency, CSV memakai BOM + escaping. Header `private, no-store`,
  `nosniff`; file tidak disimpan permanen; pembuatan tercatat di audit.
- Rate limiting dalam proses untuk login, registrasi, AI, dan sinkronisasi
  (429 + `Retry-After`); produksi multi-instance perlu Redis/gateway.
- Skrip pengujian: `security-test.ps1` (16), `a11y-check.ps1` (13),
  `load-test.mjs` (100 permintaan, p95 < 5 s), `e2e-stage6.ps1` (18).
- Dokumentasi: `docs/deployment.md`, `docs/security.md`, `docs/testing.md`,
  `docs/release-checklist.md`.

### Fondasi
- Proyek Next.js 15 + React 19 + TypeScript strict + Tailwind CSS 3.
- Sistem desain: warna merek (Navy/Mint/Emerald), tipografi Plus Jakarta Sans,
  komponen reusable (`Button`, `Field`, `States`, `Toast`, `Nav`, `PageHeader`,
  `AccountTypeIcon`, `AuthShell`, `Logo`).
- Navigasi MVP: Beranda, Transaksi, Anggaran, Wawasan, Profil (bottom nav seluler
  + side nav desktop).
- Skema database lengkap (42 tabel) di `src/lib/db/migrations/0001_init.sql`
  beserta padanan PostgreSQL/RLS di `docs/postgres-migration.md`.
- Autentikasi email/kata sandi: bcrypt cost 12, sesi token acak 256-bit dengan
  hash SHA-256 di database, cookie httpOnly/SameSite/Secure, onboarding singkat
  yang dapat dilewati, pencabutan sesi perangkat & semua sesi.
- Validasi input dengan Zod di setiap endpoint mutasi.
- Pisahan lapisan: UI → API route → repository (`store.ts`) → mesin keuangan
  murni (`engine.ts`) → SQLite lokal (siap diganti Supabase).

### Mesin keuangan inti
- Aritmetika uang bilangan bulat Rupiah; tidak ada floating point di jalur uang.
- Akun: buat, edit, arsip, saldo awal (termasuk 0), provenance saldo
  (tercatat/diimpor/terverifikasi).
- Transaksi: pemasukan/pengeluaran, pencarian, filter, pengurutan, detail, edit,
  status (draf/menunggu/selesai/gagal/dibatalkan) dengan transisi tervalidasi
  dan jejak status.
- Transfer internal: mengurangi sumber, menambah tujuan, tidak mengubah total
  gabungan, tidak dihitung sebagai pemasukan/pengeluaran.
- Pengembalian dana: penuh/sebagian, terhubung ke transaksi asli, mencegah
  melebihi sisa, idempoten, dapat diaudit.
- Anggaran: mingguan/bulanan/khusus, per kategori, ambang 50/80/100%,
  hitung ulang saat transaksi berubah atau dikembalikan.
- Rekonsiliasi: input saldo eksternal, selisih, penyesuaian eksplisit dengan
  alasan, stempel waktu, dan audit.
- Dasbor: saldo, pemasukan, pengeluaran, arus kas, sisa anggaran, ringkasan akun,
  tren, kategori, transaksi terbaru, sembunyikan saldo, periode laporan.
- Wawasan deterministik: kategori terbesar, perbandingan bulanan, arus kas.
- Deteksi duplikat sederhana (nominal + deskripsi + akun dalam jendela 10 menit).
- Idempotensi untuk mutasi melalui header `Idempotency-Key`.
- Ekspor data pribadi JSON; pengajuan penghapusan akun dengan masa tunggu 30 hari.
- Audit log untuk seluruh operasi penting.
- Status loading, kosong, dan error di semua layar pengambilan data.

### Pengujian
- 23 tes unit mesin keuangan (`npm test`) — semua lulus (`src/lib/finance/engine.test.ts`).
- 32 pemeriksaan end-to-end melalui HTTP (`scripts/e2e-test.ps1`) — semua lulus,
  mencakup saldo eksak 2jt + 3jt − 1,5jt, status pending, transfer, refund
  berlebih yang ditolak, anggaran setelah refund, idempotensi, duplikat,
  isolasi lintas pengguna, dan ekspor data.
- `npm run typecheck` lulus.
- 62 tes unit (`engine`, `stage3`, `stage5`, `queue`, `rate-limit`, `pdf`) — semua lulus.
- 32 E2E inti + 20 Tahap 3 + 15 Tahap 4 + 21 Tahap 5 + 18 Tahap 6 = 106 pemeriksaan — semua lulus.
- Keamanan 16, aksesibilitas statis 13, beban 100 permintaan (0 gagal) — lulus.
- Uji cadangan/pemulihan `scripts/test-backup-restore.ps1` — lulus.
- `npm run build` lulus (58+ rute + middleware).

---

## 2. Pekerjaan yang belum selesai

Sesuai keputusan ruang lingkup iterasi ini, fitur berikut **tidak diterapkan**:

- OAuth Google/Apple, pemulihan kata sandi, PIN aplikasi, biometrik.
- OCR struk, impor CSV, integrasi bank/e-wallet berlisensi.
- Sinkronisasi offline, antrean, konflik multi-perangkat.
- Transaksi berulang (tabel sudah disiapkan, UI/logika eksekusi belum).
- Target tabungan UI, notifikasi cerdas terjadwal, laporan CSV/PDF.
- NUVORA AI, utang, split bill, investasi mikro, langganan.
- Dasbor admin, pusat bantuan, observability terpusat, PWA service worker.
- Pengujian beban, konkurensi tingkat produksi, dan uji pemulihan cadangan
  otomatis.

Fitur-fitur tersebut diberi label “Segera Hadir” atau “Integrasi Diperlukan”
di UI. Tidak ada integrasi simulasi yang ditampilkan sebagai nyata.

---

## 3. Cacat yang diketahui

- **RLS database-native sudah aktif dan terverifikasi** di project Supabase
  uji (akses lintas pengguna menghasilkan 404).
- Pendaftaran lewat UI Supabase bisa terkena **email rate limit** pada paket
  Free. Solusi: matikan *Confirm email* di **Authentication → Providers → Email**,
  atau tunggu kuota reset. Kode sudah menampilkan pesan yang jelas bila email
  belum terkonfirmasi.
- Mode SQLite default tetap tersedia sebagai fallback tanpa kredensial.
- Transaksi `completed` hanya dapat dibatalkan dengan alasan, tetapi belum ada
  pembalikan otomatis penuh melalui transaksi kompensasi; gunakan refund untuk
  pengeluaran.
- Ekspor hanya JSON; CSV/PDF belum tersedia.
- Tidak ada mekanisme service worker/offline cache.
- Batas 200 transaksi per kueri dasbor; pagination UI belum diimplementasikan.

---

## 4. Dependensi eksternal

- Runtime: Node.js 20+, Next.js 15, React 19, better-sqlite3 (native).
- Google Fonts untuk Plus Jakarta Sans (dengan fallback sistem).
- Belum ada layanan eksternal wajib. Supabase/PostgreSQL diperlukan untuk
  produksi multi-perangkat.
- Tinjauan hukum profesional diperlukan sebelum peluncuran komersial (UU PDP
  No. 27/2022).

---

## 5. Tonggak implementasi berikutnya

1. Sebelum produksi publik: tinjauan hukum UU PDP, audit penetrasi, SAST/DAST,
   alerting terpusat, PITR/backup terenkripsi, deploy bertahap.
2. Tahap 3 (sisa): OCR struk jika penyedia tersedia; penyempurnaan mesin aturan.
3. Tahap 4 (sisa): service worker/PWA, konflik per-field, monitoring terpusat.
4. Tahap 5 (sisa): notifikasi push/email terjadwal, penyedia AI tambahan.
5. V3/V5: utang, split bill, investasi mikro dengan mitra berlisensi.
