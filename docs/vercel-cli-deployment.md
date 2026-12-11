# Deploy NUVORA tanpa GitHub (Vercel CLI)

Cocok kalau belum punya repo GitHub. Butuh: akun Vercel gratis (daftar pakai email)
dan project Supabase yang sudah ada.

## 1. Pastikan env lokal benar

`.env.local` di folder `nuvora` sudah berisi kredensial Supabase. Nilai itu akan
dipindah ke Vercel sebagai environment variables.

## 2. Jalankan Vercel CLI

Dari PowerShell di folder `nuvora`:

```powershell
npx vercel
```

Prompt yang muncul (tekan **Enter** untuk menerima default):

```
Set up and deploy "~\nuvora"?                 → Y
Which scope?                                   → pilih akunmu
Link to existing project?                      → No
What's your project's name?                    → nuvora
In which directory is your code located?       → ./  (Enter)
Want to override the detection settings?       → No
```

Vercel akan meng-upload folder dan membuat deployment **Preview**. `.env.local`,
`node_modules`, dan `.next` tidak ikut ter-upload (sudah ada di `.gitignore`).

Kalau diminta login, browser akan terbuka → login/daftar Vercel → kembali ke
PowerShell.

## 3. Isi environment variables

Cara paling gampang: buka project di dashboard Vercel →
**Settings → Environment Variables**, tambahkan:

```
NUVORA_DB_DRIVER=supabase
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxxx
SUPABASE_SERVICE_ROLE_KEY=sb_secret_xxxx
```

Centang Production + Preview, simpan.

Alternatif lewat CLI (isi satu per satu):

```powershell
npx vercel env add NUVORA_DB_DRIVER production
npx vercel env add NEXT_PUBLIC_SUPABASE_URL production
npx vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY production
npx vercel env add SUPABASE_SERVICE_ROLE_KEY production
```

Setiap perintah meminta nilai — tempel, Enter. Untuk 3 env lain pilih `production`
dan `preview` saat ditanya.

> Opsional: `NUVORA_AI_API_KEY`, `NUVORA_AI_BASE_URL`, `NUVORA_AI_MODEL`,
> `NUVORA_AI_MONTHLY_LIMIT`, `NUVORA_AI_COST_LIMIT`, `NUVORA_ALERT_WEBHOOK`.

## 4. Deploy produksi

```powershell
npx vercel --prod
```

Vercel akan mencetak URL produksi, misalnya `https://nuvora-xyz.vercel.app`.

## 5. Supabase Auth

Di Supabase → **Authentication → URL Configuration**:

- **Site URL** = `https://nuvora-xyz.vercel.app`
- **Redirect URLs** = `https://nuvora-xyz.vercel.app/**`

## 6. Uji

1. Buka `https://nuvora-xyz.vercel.app/api/health`
   → `"driver":"supabase"`, `"status":"ok"`.
2. Buka situs → daftar → onboarding → akun → transaksi → dasbor.
3. Buka dari HP dengan akun sama → data harus muncul.

## Catatan

- Setiap kali mengubah kode, jalankan lagi `npx vercel --prod`.
- Setelah project ter-link, cukup `npx vercel --prod` tanpa prompt panjang.
- Tanpa akun hosting mana pun, aplikasi tidak bisa diakses "kapan saja" —
  tunnel like ngrok hanya berjalan selama PC menyala.
- Sebelum publik luas, lengkapi `docs/compliance-handover.md`.
