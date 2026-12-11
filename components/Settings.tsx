"use client";

import Link from "next/link";
import { Check, Globe2, Languages, LockKeyhole, Smartphone, WandSparkles } from "lucide-react";

const items = [
  { icon: Globe2, label: "Bahasa", value: "Bahasa Indonesia", status: "Tersedia" },
  { icon: Smartphone, label: "Zona waktu", value: "Asia/Jakarta (UTC+7)", status: "Tersedia" },
  { icon: Languages, label: "Mata uang", value: "Rupiah Indonesia (IDR)", status: "Tersedia" },
  { icon: LockKeyhole, label: "PIN aplikasi", value: "Opsional", status: "Segera Hadir" },
];

export function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/profile" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke profil</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Pengaturan</h1>
        <p className="mt-1 text-sm text-ink-secondary">Preferensi aplikasi dan tampilan.</p>
      </div>

      <Link href="/rules" className="nv-card flex items-center gap-4 p-5 transition hover:border-emerald">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-light text-emerald"><WandSparkles className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Aturan Kategori</span>
          <span className="block text-xs text-ink-secondary">Kategorisasi otomatis yang dapat dikonfigurasi & dibatalkan</span>
        </span>
        <span className="nv-chip bg-emerald-light text-emerald-dark">Tersedia</span>
      </Link>

      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs leading-relaxed text-ink-secondary">
        Bahasa, mata uang, dan zona waktu menggunakan nilai bawah NUVORA (Bahasa Indonesia, IDR, Asia/Jakarta). Preferensi regional <strong className="text-ink">terkunci pada v1.0</strong>; pengaturan multi-mata uang dan zona waktu tambahan tersedia setelah integrasi dikonfigurasi.
      </div>

      <section className="nv-card divide-y divide-slate-100 overflow-hidden">
        {items.map(({ icon: Icon, label, value, status }) => (
          <div key={label} className="flex items-center gap-4 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-ink-secondary"><Icon className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">{label}</span>
              <span className="block text-xs text-ink-secondary">{value}</span>
            </span>
            <span className={`nv-chip ${status === "Tersedia" ? "bg-emerald-light text-emerald-dark" : "bg-slate-100 text-ink-secondary"}`}>
              {status === "Tersedia" && <Check className="h-3.5 w-3.5" />} {status}
            </span>
          </div>
        ))}
      </section>

      <div className="nv-card p-5 text-xs leading-relaxed text-ink-secondary">
        Format tanggal yang digunakan: <strong className="text-ink">DD/MM/YYYY</strong>. Semua nominal disimpan sebagai bilangan bulat Rupiah tanpa desimal. Perubahan zona waktu dan multi-mata uang akan mengikuti aturan konversi historis yang eksplisit saat diaktifkan.
      </div>
    </div>
  );
}
