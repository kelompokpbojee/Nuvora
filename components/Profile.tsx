"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bell,
  ChevronRight,
  CloudUpload,
  Download,
  Fingerprint,
  HelpCircle,
  History,
  LogOut,
  Pencil,
  Save,
  ShieldCheck,
  Target,
  Trash2,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/Button";
import { ErrorState, LoadingState } from "@/components/States";
import { useToast } from "@/components/Toast";

interface ProfileData {
  user: {
    id: string; email: string; fullName: string | null; onboarded: boolean;
    balanceHidden: boolean; financialGoal: string | null; timezone: string; currency: string;
  };
  sessions: Array<{ id: string; deviceName: string | null; lastSeenAt: string; current: boolean }>;
}

export function ProfilePage() {
  const router = useRouter();
  const toast = useToast();
  const [data, setData] = useState<ProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ displayName: "", financialGoal: "" });

  const load = useCallback(() => {
    fetch("/api/profile")
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "Gagal memuat profil.");
        return body as ProfileData;
      })
      .then((body) => {
        setData(body);
        setForm({
          displayName: body.user.fullName ?? "",
          financialGoal: body.user.financialGoal ?? "",
        });
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        displayName: form.displayName.trim(),
        financialGoal: form.financialGoal.trim() || null,
      }),
    });
    if (res.ok) {
      toast("Profil diperbarui.");
      setEditing(false);
      load();
      router.refresh();
    } else {
      toast("Gagal menyimpan profil.", "error");
    }
    setSaving(false);
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <LoadingState label="Memuat profil..." />;

  const links = [
    { href: "/settings", label: "Pengaturan", desc: "Bahasa, mata uang, zona waktu", icon: UserRound },
    { href: "/privacy", label: "Privasi & Keamanan", desc: "Sesi aktif, izin, keamanan akun", icon: ShieldCheck },
    { href: "/notifications", label: "Notifikasi", desc: "Peringatan anggaran & pengingat", icon: Bell },
    { href: "/export", label: "Ekspor Data", desc: "Unduh salinan data pribadimu", icon: Download },
    { href: "/sync", label: "Sinkronisasi", desc: "Status offline & antrean perangkat", icon: CloudUpload },
    { href: "/audit", label: "Jejak Audit", desc: "Riwayat perubahan penting akun", icon: History },
  ];

  const soon = [
    { label: "Pemindai struk (OCR)", icon: Fingerprint },
    { label: "Pusat bantuan", icon: HelpCircle },
  ];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-emerald">Akun</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Profil</h1>
      </div>

      <section className="nv-card p-5">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-navy text-lg font-extrabold text-mint">
            {(data.user.fullName ?? data.user.email).slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold text-navy">{data.user.fullName ?? "Pengguna NUVORA"}</p>
            <p className="truncate text-sm text-ink-secondary">{data.user.email}</p>
            <p className="mt-1 text-[11px] text-ink-secondary">{data.user.currency} · {data.user.timezone}</p>
          </div>
          <Button size="sm" variant="secondary" onClick={() => setEditing((v) => !v)}>
            <Pencil className="h-3.5 w-3.5" /> {editing ? "Batal" : "Edit"}
          </Button>
        </div>
        {data.user.financialGoal && (
          <p className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-light/50 p-3 text-sm text-ink">
            <Target className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
            <span><span className="block text-[11px] font-semibold uppercase tracking-wide text-emerald-dark">Tujuan keuangan</span>{data.user.financialGoal}</span>
          </p>
        )}
        {editing && (
          <form onSubmit={saveProfile} className="mt-5 space-y-4 border-t border-slate-100 pt-5">
            <div>
              <label className="nv-label" htmlFor="displayName">Nama tampilan</label>
              <input id="displayName" className="nv-input" maxLength={80} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
            </div>
            <div>
              <label className="nv-label" htmlFor="goal">Tujuan keuangan (opsional)</label>
              <input id="goal" className="nv-input" maxLength={120} placeholder="Contoh: Dana darurat 6 bulan" value={form.financialGoal} onChange={(e) => setForm({ ...form, financialGoal: e.target.value })} />
            </div>
            <Button type="submit" loading={saving}><Save className="h-4 w-4" /> Simpan profil</Button>
          </form>
        )}
      </section>

      <section className="nv-card divide-y divide-slate-100 overflow-hidden">
        {links.map(({ href, label, desc, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-4 p-4 transition hover:bg-slate-50">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-light text-emerald"><Icon className="h-5 w-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink">{label}</span>
              <span className="block text-xs text-ink-secondary">{desc}</span>
            </span>
            <ChevronRight className="h-4 w-4 text-ink-secondary" />
          </Link>
        ))}
      </section>

      <section className="nv-card p-5">
        <h2 className="font-bold text-navy">Segera Hadir</h2>
        <p className="mt-1 text-xs text-ink-secondary">Fitur berikut memerlukan integrasi atau dibangun pada tahap lanjutan.</p>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {soon.map(({ label, icon: Icon }) => (
            <li key={label} className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-xs text-ink-secondary">
              <Icon className="h-4 w-4" /> {label}
              <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-ink-secondary">Integrasi Diperlukan</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={logout}><LogOut className="h-4 w-4" /> Keluar</Button>
        <Link href="/delete-account" className="nv-btn border border-danger/20 bg-danger/5 text-danger hover:bg-danger/10"><Trash2 className="h-4 w-4" /> Hapus akun</Link>
      </div>
      <p className="text-center text-[11px] text-ink-secondary">NUVORA v1.0 · Uangmu, Kendalimu.</p>
    </div>
  );
}
