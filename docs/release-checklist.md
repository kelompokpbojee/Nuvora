# NUVORA v1.0 — Checklist Rilis

## Fungsional

- [x] Registrasi/login, onboarding, sesi & pencabutan
- [x] Multi-akun, transaksi, transfer, refund, pembatalan beraudit
- [x] Anggaran, rekonsiliasi, dasbor data aktual
- [x] Aturan kategori, impor CSV, transaksi berulang
- [x] Offline queue, sinkronisasi idempoten, resolusi konflik
- [x] Target tabungan, notifikasi cerdas, AI fallback
- [x] Laporan CSV/PDF untuk 7 jenis
- [x] Ekspor data pribadi & penghapusan akun

## Kualitas

- [x] 62 tes unit lulus
- [x] 106 pemeriksaan E2E SQLite lulus
- [x] 58 pemeriksaan E2E Supabase lulus (inti + Tahap 3–6)
- [x] Uji keamanan 16 pemeriksaan lulus
- [x] Uji aksesibilitas statis 13 pemeriksaan lulus
- [x] Uji beban ringan 100 permintaan, 0 gagal
- [x] Uji cadangan/pemulihan lulus
- [x] TypeScript strict & build produksi lulus

## Keamanan & kepatuhan

- [x] RLS Supabase disiapkan & diuji untuk mode inti
- [x] Rate limiting pada endpoint sensitif
- [x] Tidak ada kunci/service-role di frontend
- [x] Error tidak membocorkan stack trace
- [x] Analitik tidak menerima data finansial
- [ ] Tinjauan hukum UU PDP No. 27/2022 oleh profesional
- [ ] Audit penetrasi pihak ketiga
- [ ] SAST/DAST dalam pipeline CI

## Operasional

- [x] Dokumentasi lingkungan & deployment
- [x] Prosedur rollback & uji restore cadangan
- [x] Health endpoint & log audit/observability
- [ ] Alerting terpusat & monitoring Core Web Vitals
- [ ] PITR/backup terenkripsi di produksi
- [ ] Deploy bertahap 10% → 50% → 100%

## Batasan diketahui

- OCR struk menunggu penyedia; label "Integrasi Diperlukan".
- Notifikasi belum dijadwalkan otomatis (push/email).
- Service worker/PWA penuh belum ada; flush offline saat jaringan kembali.
- Konflik sinkronisasi per transaksi, bukan per field.
- Investasi mikro, utang, split bill, langganan, dan dasbor admin tidak dibangun.
- Mode Supabase Tahap 3–6 baru diuji lewat API, belum lewat UI browser.

## Keputusan rilis

Layak untuk ** staging / dogfooding**. Produksi publik menunggu item checklist
kepatuhan dan operasional yang masih terbuka.
