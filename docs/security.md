# NUVORA — Pertimbangan Keamanan

## Autentikasi & sesi

- Kata sandi di-hash dengan bcrypt cost 12; tidak pernah disimpan plaintext.
- Sesi lokal: token acak 256-bit, hanya hash SHA-256 di database, cookie
  httpOnly + SameSite=Lax + Secure di produksi.
- Supabase Auth: cookie dikelola `@supabase/ssr`, di-refresh oleh middleware.
- Pencabutan sesi per perangkat dan semua sesi tersedia.

## Otorisasi & isolasi data

- Setiap tabel user-owned memiliki `user_id` dan RLS di PostgreSQL.
- Repository memfilter `user_id` dari sesi tervalidasi; uji isolasi lintas user
  tercakup dalam `security-test.ps1` (baca & ubah transaksi user lain → 404).
- Service-role key hanya di server; tidak pernah dikirim ke browser.

## Perlindungan input

- Zod memvalidasi semua payload mutasi.
- Nominal bilangan bulat, batas ukuran file CSV, dan batas tanggal.
- Operasi keuangan majemuk memakai transaksi database / RPC atomik.

## Rate limiting

- Login: 5 percobaan per email/IP per 15 menit → 429 + `Retry-After`.
- Registrasi: 8 per email/IP per jam.
- AI: 10 pertanyaan per menit per pengguna + batas 50/bulan dan plafon biaya.
- Sinkronisasi: 60 operasi per menit per pengguna.
- Implementasi dalam proses; produksi multi-instance harus memakai Redis /
  gateway rate limiting.

## Privasi

- Tidak menyimpan biometrik mentah, PIN bank, atau OTP.
- Error browser disanitasi; tidak ada nominal/deskripsi/saldo ke analitik.
- Laporan dibuat per permintaan dengan `Cache-Control: private, no-store` dan
  `X-Content-Type-Options: nosniff`; tidak ada file tersimpan yang perlu kedaluwarsa.
- Ekspor data pribadi tersedia; penghapusan akun memakai masa tunggu 30 hari.
- Patuhi UU No. 27/2022; tinjauan hukum profesional diperlukan sebelum rilis publik.

## Deteksi penyalahgunaan

- `security_events` dan `audit_logs` mencatat peristiwa sensitif.
- Deteksi duplikat transaksi, ambiguity refund, dan konflik sinkronisasi.
- Positif palsu diminimalkan dengan ambang deterministik dan kebijakan eksplisit.

## Belum ada

- WAF, bot management, secret rotation otomatis, SSO admin, dan SAST/DAST
  otomatis dalam pipeline.
- Tinjauan penetrasi manual oleh pihak ketiga.
