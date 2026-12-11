# NUVORA — Paket Serah Terima Kepatuhan

Dokumen ini menyiapkan bahan yang dibutuhkan pihak eksternal. Semua berstatus
**DRAFT** dan perlu ditinjau/ditandatangani oleh profesional.

## Untuk konsultan hukum (UU No. 27/2022)

1. `docs/privacy-policy.md` — draft kebijakan privasi.
2. `docs/data-inventory.md` — inventaris 37 tabel, kategori data, tujuan,
   retensi usulan, dan pihak ketiga.
3. `docs/security.md` — kontrol keamanan yang sudah diterapkan.

Yang perlu diputuskan pengacara:

- identitas & kontak pengendali data;
- dasar hukum pemrosesan & keabsahan persetujuan;
- masa retensi final (usulan sudah ada di inventaris);
- DPA dengan Supabase;
- dasar transfer data ke region Singapura;
- SOP insiden & notifikasi ke otoritas;
- teks final kebijakan privasi.

## Untuk pentester

1. `docs/penetration-test-scope.md` — ruang lingkup, akun uji, aturan main.
2. `docs/security.md` — kontrol yang sudah ada (untuk diverifikasi, bukan
   dianggap benar).
3. Akses staging + dua akun uji (disediakan pemilik).

Yang perlu diisi sebelum uji: URL staging, akun uji, jadwal, kontak eskalasi.

## Untuk tim operasional

1. `docs/deployment.md` — matriks lingkungan, deploy bertahap, rollback.
2. `docs/production-readiness.md` — CI/SAST/DAST, cadangan terenkripsi, alerting.
3. `docs/release-checklist.md` — status item rilis.
4. `docs/testing.md` — cara menjalankan seluruh pengujian.

Yang masih perlu tindakan eksternal:

- aktifkan Supabase PITR (paket Pro) & uji restore;
- konfigurasi webhook alert/Sentry;
- monitor uptime `/api/health` tiap 5 menit;
- deploy bertahap 10% → 50% → 100% + rollback.

## Pernyataan jujur

Tinjauan hukum dan audit penetrasi **belum dilakukan**. Keberadaan dokumen ini
tidak boleh diartikan sebagai sertifikasi kepatuhan atau jaminan keamanan.
