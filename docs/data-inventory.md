# DRAFT — Inventaris Data Pribadi NUVORA

> **Status: DRAFT untuk tinjauan hukum.** Daftar ini merefleksikan skema aktual
> di `supabase/migration*.sql` dan `src/lib/db/migrations/`. Retensi adalah
> usulan, bukan kebijakan yang telah disetujui.

## Prinsip

- Setiap tabel milik pengguna memiliki kolom `user_id` dan dilindungi RLS
  (`auth.uid() = user_id`).
- Tabel tanpa `user_id` (`users`, `audit_logs_admin`) hanya diakses oleh proses
  server/admin dengan hak minimum.
- Tidak ada deskripsi transaksi, saldo, atau nominal yang dikirim ke analitik
  pihak ketiga.

## Inventaris tabel

| Tabel | Kategori data | Tujuan | Retensi usulan | Akses |
|---|---|---|---|---|
| `users` | email, nama, hash kata sandi, preferensi regional | Identitas & autentikasi | Sampai penghapusan akun | Server-only / Supabase Auth |
| `sessions` | token hash, perangkat, waktu | Manajemen sesi | 30 hari | Pemilik + server |
| `profiles` | nama tampilan, tujuan keuangan, saldo disembunyikan | Preferensi profil | Sampai penghapusan | Pemilik (RLS) |
| `categories` | nama, ikon, warna kategori | Kategorisasi | Sampai penghapusan | Pemilik (RLS) |
| `accounts` | nama, jenis, saldo awal, institusi, sumber saldo | Sumber dana | Sampai penghapusan/arsip | Pemilik (RLS) |
| `transactions` | nominal, jenis, deskripsi, tanggal, status, versi | Catatan keuangan inti | 5 tahun | Pemilik (RLS) |
| `transaction_status_history` | perubahan status, alasan, aktor | Jejak audit | 5 tahun | Pemilik (RLS) |
| `transfers` | akun sumber/tujuan, nominal, waktu | Transfer internal | 5 tahun | Pemilik (RLS) |
| `refunds` | nominal, alasan, referensi, sumber | Pengembalian dana | 5 tahun | Pemilik (RLS) |
| `budgets` | nama, nominal, periode, ambang | Pengendalian pengeluaran | Sampai diarsipkan | Pemilik (RLS) |
| `reconciliations` | saldo tercatat/eksternal, selisih, konfirmasi | Rekonsiliasi | 5 tahun | Pemilik (RLS) |
| `reconciliation_adjustments` | nominal penyesuaian, alasan | Jejak penyesuaian | 5 tahun | Pemilik (RLS) |
| `audit_logs` | entitas, aksi, ringkasan | Jejak audit | 5 tahun | Pemilik (RLS) |
| `idempotency_keys` | kunci & hasil operasi | Pencegahan duplikat | 90 hari | Pemilik (RLS) |
| `notification_preferences` | preferensi, jam tenang | Pengaturan notifikasi | Sampai penghapusan | Pemilik (RLS) |
| `notification_logs` | judul, isi, dedupe key | Riwayat notifikasi | 12 bulan | Pemilik (RLS) |
| `user_consents` | tujuan, status, waktu | Bukti persetujuan | 5 tahun | Pemilik (RLS) |
| `connected_integrations` | penyedia, status, scope | Integrasi dapat dicabut | Sampai dicabut | Pemilik (RLS) |
| `savings_goals` | nama, target, tanggal | Target tabungan | Sampai diarsipkan | Pemilik (RLS) |
| `savings_contributions` | nominal, catatan, jenis | Kontribusi tabungan | 5 tahun | Pemilik (RLS) |
| `recurring_transactions` | jadwal, nominal, akun | Transaksi berulang | Sampai dibatalkan | Pemilik (RLS) |
| `recurring_execution_logs` | tanggal eksekusi, status | Idempotensi eksekusi | 12 bulan | Pemilik (RLS) |
| `category_rules` | pola, prioritas, status | Aturan kategorisasi | Sampai dihapus | Pemilik (RLS) |
| `import_batches` | nama file, status, ringkasan | Riwayat impor | 12 bulan | Pemilik (RLS) |
| `import_rows` | nomor baris, alasan, cuplikan baris | Penelusuran impor gagal | 12 bulan | Pemilik (RLS) |
| `sync_operations` | client id, status, percobaan | Antrean sinkronisasi | 90 hari | Pemilik (RLS) |
| `observability_events` | jenis, pesan sanitized | Keandalan aplikasi | 12 bulan | Server/admin |
| `ai_usage` | jumlah permintaan, token, estimasi biaya | Batas penggunaan AI | 12 bulan | Pemilik (RLS) |
| `ai_requests` | pertanyaan, jawaban, dasar perhitungan | Riwayat asisten | 12 bulan | Pemilik (RLS) |
| `account_deletion_requests` | status, waktu permintaan | Alur penghapusan | 5 tahun | Pemilik (RLS) |
| `support_tickets` | subjek, status | Dukungan | 24 bulan | Pemilik (RLS) |
| `subscriptions` | paket, status, perpanjangan | Hak akses (arsitektur) | Sampai berhenti | Pemilik (RLS) |
| `trusted_devices` | nama perangkat, fingerprint | Perangkat tepercaya | Sampai dicabut | Pemilik (RLS) |
| `security_events` | jenis, keparahan, detail | Deteksi penyalahgunaan | 12 bulan | Server/admin |
| `data_export_jobs` | status, path file, kedaluwarsa | Ekspor data | 30 hari | Pemilik (RLS) |
| `audit_logs_admin` | aksi admin, ringkasan | Akuntabilitas admin | 5 tahun | Admin-only |

## Catatan pemroses pihak ketiga

- **Supabase** — pemroses database/auth; perlu DPA & analisis transfer lintas batas.
- **Penyedia AI (opsional)** — hanya menerima ringkasan angka agregat; bukan
  deskripsi transaksi atau identitas.
- **Webhook alert (opsional)** — hanya teks error yang sudah disanitasi.
- **Google Fonts** — tidak menerima data keuangan; pertimbangkan self-hosting bila
  regulator mensyaratkan.

## Kesenjangan yang perlu diselesaikan sebelum produksi

- Retensi belum diimplementasikan sebagai job otomatis (baru kebijakan tertulis).
- Kebijakan penghapusan dari cadangan & pemroses pihak ketiga perlu SOP final.
- DPA Supabase & dasar transfer data ke Singapura belum ditandatangani.
