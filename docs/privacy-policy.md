# DRAFT — Kebijakan Privasi NUVORA

> **Status: DRAFT untuk tinjauan hukum.** Dokumen ini disusun sebagai bahan kerja
> konsultan hukum. Bukan pernyataan kepatuhan dan bukan nasihat hukum.
> Sesuaikan identitas pengendali, alamat, kontak, dan masa retensi sebelum
> dipublikasikan. Dasar hukum: UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.

## 1. Pengendali Data Pribadi

- Nama: `[NamaPengendali / PT ...]`
- Alamat: `[Alamat]`
- Kontak privasi: `[email@domain]`
- Produk: NUVORA — aplikasi keuangan pribadi, pasar Indonesia.

## 2. Data Pribadi yang Diproses

| Kategori | Contoh | Sumber |
|---|---|---|
| Identitas akun | nama tampilan, email | Pengguna saat pendaftaran |
| Data keuangan | akun/bank/dompet, transaksi, transfer, anggaran, target tabungan, rekonsiliasi | Input pengguna & impor CSV yang disetujui |
| Preferensi | bahasa, mata uang, zona waktu, notifikasi, saldo disembunyikan | Pengguna |
| Data teknis & sesi | cookie sesi, perangkat tepercaya, alamat IP, stempel waktu | Otomatis saat penggunaan |
| Log aktivitas | jejak audit transaksi, peristiwa keamanan, error aplikasi yang disanitasi | Otomatis |
| Persetujuan | consent integrasi/impor, riwayat pemberian & pencabutan | Pengguna |

NUVORA **tidak** menyimpan kata sandi plaintext, PIN perbankan, OTP, atau templat
biometrik mentah.

## 3. Tujuan Pemrosesan

1. Menyelenggarakan layanan pencatatan & analisis keuangan.
2. Menghitung saldo, anggaran, dan laporan secara akurat.
3. Menjaga keamanan akun, mencegah penipuan, dan mendeteksi duplikat.
4. Memberikan notifikasi yang diminta pengguna.
5. Mematuhi kewajiban hukum dan menangani permintaan subjek data.

## 4. Dasar Pemrosesan

- **Persetujuan** — untuk impor data, integrasi opsional, dan notifikasi.
- **Pelaksanaan kontrak layanan** — untuk data akun & transaksi yang diperlukan
  agar aplikasi berfungsi.
- **Kepentingan sah** — untuk keamanan & pencegahan penyalahgunaan, dengan
  pembatasan dan pencatatan.
- **Kewajiban hukum** — untuk retensi catatan keuangan tertentu.

Persetujuan dapat dicabut melalui menu Privasi & Keamanan. Pencabutan tidak
menghapus data yang telah diproses secara sah sebelumnya.

## 5. Penyimpanan & Retensi (usulan — perlu persetujuan hukum)

| Kategori | Retensi usulan |
|---|---|
| Data akun & transaksi aktif | Sampai akun dihapus + masa tunggu 30 hari |
| Log audit keuangan | 5 tahun (integritas catatan keuangan) |
| Log notifikasi & observability | 12 bulan |
| Riwayat percakapan AI | 12 bulan |
| Cadangan | 90 hari, terenkripsi, diuji pemulihannya |
| Bukti persetujuan | 5 tahun setelah pencabutan |

## 6. Pihak Ketiga & Transfer Data

| Pihak | Peran | Lokasi | Catatan |
|---|---|---|---|
| Supabase | database, autentikasi, penyimpanan | Singapura | Perlu DPA |
| Google Fonts | font antarmuka | Global | Tidak menerima data keuangan |
| Penyedia AI (opsional) | asisten, hanya ringkasan angka agregat | Sesuai konfigurasi | Kunci di server; tidak menerima deskripsi transaksi |
| Webhook alert (opsional) | notifikasi error internal | Sesuai konfigurasi | Hanya pesan tersanitasi |

Transfer ke luar Indonesia (region Singapura) akan diungkapkan dalam kebijakan
final dan perlu dasar hukum yang sesuai.

## 7. Hak Subjek Data

Pengguna dapat:

- mengakses & meninjau kategori data (halaman Privasi & Keamanan);
- mengoreksi data (profil, transaksi, kategori, anggaran);
- menghapus data (permintaan penghapusan akun dengan konfirmasi + masa tunggu);
- membatasi pemrosesan & mencabut persetujuan;
- menolak pemrosesan untuk tujuan tertentu;
- mendapatkan salinan data (**Ekspor Data**, format JSON);
- memindahkan data ke penyedia lain (portabilitas).

Permintaan diajukan melalui menu Privasi & Keamanan atau kontak di atas.
NUVORA akan menanggapi sesuai batas waktu yang diatur regulasi.

## 8. Keamanan

- Kata sandi di-hash dengan bcrypt; sesi berbasis cookie httpOnly, SameSite, Secure.
- Row Level Security pada database dengan `auth.uid() = user_id`.
- Rate limiting pada autentikasi, AI, dan sinkronisasi.
- Nominal disimpan sebagai bilangan bulat, operasi keuangan dalam transaksi DB.
- Cadangan terenkripsi AES-256-GCM; uji pemulihan berkala.
- Error yang dikirim keluar disanitasi; tidak ada nominal/deskripsi ke analitik.

## 9. Insiden Data Pribadi

Prosedur internal: identifikasi → pembatasan → pemberitahuan ke pengendali →
pengajuan notifikasi ke otoritas & subjek data sesuai UU PDP → pemulihan →
dokumentasi akar masalah. Belum ada SOP final; perlu disetujui hukum.

## 10. Perubahan Kebijakan

Perubahan material akan diumumkan di aplikasi. Tanggal versi dicantumkan pada
dokumen final.

---

**Diperlukan sebelum publikasi:** identitas pengendali, kontak, persetujuan
retensi, DPA Supabase, dasar transfer data lintas batas, dan tanda tangan
tinjauan hukum.
