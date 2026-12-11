# DRAFT — Ruang Lingkup Audit Penetrasi NUVORA

> **Status: DRAFT untuk pentester.** Isi target, akun uji, jadwal, dan kontak
> sebelum pelaksanaan. Dokumen ini bukan izin untuk menguji produksi.

## 1. Target

| Lingkungan | URL | Driver | Catatan |
|---|---|---|---|
| Staging | `[https://staging.example.com]` | supabase (project staging) | Target utama |
| Lokal | `http://localhost:3000` | sqlite atau supabase | Untuk reproduksi |
| Produksi | ❌ Dilarang | — | Tidak termasuk ruang lingkup |

## 2. Akun uji

| Peran | Email | Kata sandi | Hak |
|---|---|---|---|
| Pengguna A | `[user-a@staging]` | `[password]` | Pengguna biasa |
| Pengguna B | `[user-b@staging]` | `[password]` | Pengguna biasa, untuk uji isolasi |
| Admin | ❌ Tidak disediakan | — | Dasbor admin belum dibangun |

Buat data uji sendiri: akun, transaksi, anggaran, impor CSV, target tabungan.
**Jangan gunakan data produksi.**

## 3. Fokus pengujian

1. **Autentikasi & sesi** — registrasi, login, rate limiting (429 + `Retry-After`),
   session fixation, logout, pencabutan sesi, cookie flags.
2. **Isolasi data (RLS)** — akses lintas pengguna pada `/api/transactions/[id]`,
   `/api/accounts/[id]`, `/api/goals/[id]`, `/api/budgets/[id]`, `/api/reports`,
   `/api/export`. Harus mengembalikan 404/401, bukan data pengguna lain.
3. **Integritas keuangan** — transfer, refund, rekonsiliasi, idempotensi
   (`Idempotency-Key`), konflik versi (`expectedVersion`), duplikat transaksi.
4. **Input & unggahan** — CSV (ukuran, escape, path traversal), Zod validation,
   nominal negatif/desimal, tanggal invalid.
5. **AI & webhook** — apakah kunci API/service-role bocor ke frontend, apakah
   ringkasan data finansial dikirim ke pihak ketiga.
6. **Laporan** — header `Cache-Control: private, no-store`, `nosniff`,
   otorisasi unduhan PDF/CSV.
7. **Sinkronisasi offline** — replay antrean, idempotensi server, konflik.
8. **Keamanan umum** — XSS, CSRF (cookie SameSite), security headers, error
   yang membocorkan stack trace.

## 4. Di luar ruang lingkup

- Uji DoS / beban berlebih.
- Social engineering, phishing, atau rekayasa fisik.
- Eksploitasi infrastruktur penyedia (Supabase/Vercel).
- Akses ke akun atau data pengguna sungguhan.
- Perubahan konfigurasi produksi.

## 5. Aturan main

- Uji hanya pada staging & akun uji yang disediakan.
- Hindari penghapusan data pengguna lain; gunakan akun sendiri.
- Laporkan temuan kritis **segera** (yaitu hentikan uji lebih lanjut pada temuan
  tersebut sampai dikonfirmasi).
- Bukti: permintaan/respons (tanpa data pribadi nyata), langkah reproduksi,
  dampak, dan saran perbaikan.
- Jangan publikasikan temuan sebelum perbaikan & retest disepakati.

## 6. Hasil yang diharapkan

- Laporan temuan dengan peringkat (critical/high/medium/low/informational).
- Daftar endpoint yang diuji & statusnya.
- Catatan false positive & alasannya.
- Retest setelah perbaikan.

## 7. Kontak & jadwal

- Koordinator: `[nama]`, `[email]`
- Jendela pengujian: `[tanggal – tanggal]`
- Eskalasi temuan kritis: `[kontak]`

## 8. Kesiapan aplikasi saat ini

Bukti pengujian internal yang sudah ada (bukan pengganti audit eksternal):

- 62 unit test; 106 E2E SQLite; 58 E2E Supabase.
- Uji keamanan internal: 16 pemeriksaan (otorisasi, rate limit, kebocoran kunci, header laporan).
- Uji aksesibilitas statis: 13 pemeriksaan.
- SAST (CodeQL) & DAST (ZAP baseline) tersedia di workflow CI.
