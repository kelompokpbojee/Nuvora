# NUVORA — Deploy ke Vercel (Supabase mode)

Panduan ini membuat aplikasi bisa diakses dari mana saja. **Belum** termasuk
kepatuhan publik (lihat `docs/compliance-handover.md`).

## 1. Siapkan repository GitHub

Folder kerja saat ini bukan git repo. Inisialisasi hanya folder `nuvora`:

```powershell
cd "C:\Users\Eric Wijaya\Downloads\Web Cafe Eric\nuvora"
git init
git add .
git commit -m "NUVORA v1.0 - MVP"
git remote add origin https://github.com/<username>/nuvora.git
git branch -M main
git push -u origin main
```

`.gitignore` sudah mengecualikan `node_modules`, `.next`, `.env.local`, `data/*.db*`,
dan `backups/*.db`. **Jangan** commit `.env.local` — service-role key akan masuk
ke Vercel sebagai environment variable, bukan ke Git.

> Kalau kamu ingin satu repo untuk folder induk yang berisi juga `web-cafe-eric`,
> tetap init di folder `nuvora` saja agar tidak tercampur.

## 2. Import ke Vercel

1. Buka https://vercel.com → **Add New → Project**.
2. Pilih repository `nuvora` → **Import**.
3. Jika repo root adalah folder `nuvora`, biarkan **Root Directory** kosong.
   Jika repo root adalah folder induk, set **Root Directory = `nuvora`**.
4. Framework: **Next.js** (terdeteksi otomatis).
5. Node.js version: pilih **20.x** (sesuai `engines`).
6. Belum klik Deploy — isi environment variables dulu.

## 3. Environment variables Vercel

Masuk **Settings → Environment Variables**. Centang **Production**, **Preview**,
dan **Development** untuk semua yang relevan.

| Nama | Nilai | Catatan |
|---|---|---|
| `NUVORA_DB_DRIVER` | `supabase` | Wajib. Tanpa ini Vercel memakai SQLite (tidak cocok) |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxxx.supabase.co` | Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_...` atau anon key | Boleh ke browser |
| `SUPABASE_SERVICE_ROLE_KEY` | `sb_secret_...` atau service-role | **SERVER ONLY** — jangan pakai prefix `NEXT_PUBLIC_` |
| `NUVORA_AI_API_KEY` | opsional | Tanpa ini AI pakai wawasan deterministik |
| `NUVORA_AI_BASE_URL` | opsional | Default `https://api.openai.com/v1` |
| `NUVORA_AI_MODEL` | opsional | Default `gpt-4o-mini` |
| `NUVORA_AI_MONTHLY_LIMIT` | opsional | Default `50` |
| `NUVORA_AI_COST_LIMIT` | opsional | Default `100000` (minor Rupiah) |
| `NUVORA_ALERT_WEBHOOK` | opsional | Slack/Discord webhook untuk alert error |

Setelah menambah/mengubah env var, **Redeploy** (env var tidak aktif untuk
deployment lama).

## 4. Supabase Auth redirect

Di Supabase: **Authentication → URL Configuration**

- **Site URL** = `https://<project>.vercel.app` (atau domain final)
- **Redirect URLs** = `https://<project>.vercel.app/**`

Ini penting agar sesi & (jika nanti aktif) tautan email kembali ke domain benar.
Karena *Confirm email* sudah dimatikan, pendaftaran langsung membuat sesi.

## 5. Deploy & smoke test

Klik **Deploy**. Setelah selesai:

1. Buka `https://<project>.vercel.app/api/health`
   → harus `"driver":"supabase"`, `"status":"ok"`.
2. Buka situs → daftar → onboarding → buat akun → catat transaksi → dasbor.
3. Cek halaman Anggaran, Wawasan, Sinkronisasi, dan unduh laporan CSV/PDF.
4. Buka dari HP (browser berbeda) dengan akun sama → data harus muncul
   (membuktikan multi-perangkat bekerja).

## 6. Catatan middleware

Build menampilkan warning Edge Runtime dari `@supabase/ssr`. Jika di Vercel
sesi tidak tersimpan/ter-refresh, salah satu solusi:

- aktifkan Node middleware di `next.config.ts`:
  `experimental: { nodeMiddleware: true }`, atau
- hapus `src/middleware.ts` (cookie tetap ditulis oleh route handler auth;
  hanya auto-refresh yang hilang).

Uji dulu di Preview sebelum ubah produksi.

## 7. Rollback

Vercel → **Deployments** → pilih deployment terakhir yang sehat → **⋯ → Promote
to Production**. Simpan hash commit di ringkasan rilis.

Perubahan env var yang salah juga bisa di-rollback dari **Environment Variables**
lalu redeploy.

## 8. Setelah deploy

- Tambahkan custom domain + SSL di Vercel → Settings → Domains.
- Aktifkan PITR di Supabase Pro & jadwalkan uji restore.
- Pasang monitoring uptime yang ping `/api/health` tiap 5 menit.
- Isi `NUVORA_ALERT_WEBHOOK` agar error produksi masuk Slack/Discord.
- Lengkapi dokumen kepatuhan sebelum publik luas (`docs/compliance-handover.md`).
