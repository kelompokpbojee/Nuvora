"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock3, Monitor, ShieldCheck, Trash2 } from "lucide-react";
import { Button } from "@/components/Button";
import { ErrorState, LoadingState } from "@/components/States";
import { useToast } from "@/components/Toast";

interface Session { id: string; deviceName: string | null; lastSeenAt: string; createdAt: string; expiresAt: string }

export function PrivacyPage() {
  const router = useRouter();
  const toast = useToast();
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((b) => setSessions(b.sessions ?? []))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function revoke(id: string) {
    if (!confirm("Cabut sesi ini? Perangkat tersebut harus masuk kembali.")) return;
    const res = await fetch(`/api/sessions/${id}`, { method: "DELETE" });
    if (res.ok) { toast("Sesi dicabut."); load(); }
    else toast("Gagal mencabut sesi.", "error");
  }

  async function revokeAll() {
    if (!confirm("Cabut semua sesi aktif, termasuk perangkat ini?")) return;
    const res = await fetch("/api/sessions", { method: "DELETE" });
    if (res.ok) { toast("Semua sesi dicabut. Silakan masuk kembali."); router.push("/login"); router.refresh(); }
    else toast("Gagal mencabut sesi.", "error");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/profile" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke profil</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Privasi & Keamanan</h1>
        <p className="mt-1 text-sm text-ink-secondary">Data keuanganmu tetap milikmu.</p>
      </div>

      <section className="nv-card p-5">
        <h2 className="flex items-center gap-2 font-bold text-navy"><ShieldCheck className="h-5 w-5 text-emerald" /> Perlindungan data</h2>
        <ul className="mt-4 space-y-3 text-sm text-ink-secondary">
          {[
            "Kata sandi disimpan sebagai hash bcrypt—tidak pernah sebagai teks biasa.",
            "Semua data milik pengguna dipisahkan berdasarkan identitas akun (RLS pada PostgreSQL).",
            "Saldo dan transaksi dihitung dengan aritmetika bilangan bulat yang eksak.",
            "Biometrik, PIN perbankan, dan OTP tidak pernah disimpan.",
            "Kami mematuhi prinsip UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi.",
          ].map((point) => (
            <li key={point} className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald" />
              {point}
            </li>
          ))}
        </ul>
      </section>

      <section className="nv-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-bold text-navy"><Monitor className="h-5 w-5 text-navy" /> Sesi aktif</h2>
          <Button variant="secondary" size="sm" onClick={revokeAll} className="text-xs">Cabut semua</Button>
        </div>
        {error && <div className="mt-4"><ErrorState message={error} compact /></div>}
        {!sessions ? <LoadingState /> : (
          <ul className="mt-4 divide-y divide-slate-100">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-ink-secondary"><Monitor className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{s.deviceName ?? "Perangkat"}</p>
                  <p className="flex items-center gap-1 text-[11px] text-ink-secondary"><Clock3 className="h-3 w-3" /> Terakhir aktif {new Date(s.lastSeenAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</p>
                </div>
                <Button variant="ghost" size="sm" className="text-xs text-danger" onClick={() => revoke(s.id)}>Cabut</Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="nv-card p-5">
        <h2 className="font-bold text-navy">Hak data & integrasi</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link href="/export" className="rounded-xl border border-slate-200 p-4 text-sm font-semibold text-ink transition hover:border-emerald">Ekspor data pribadi →</Link>
          <Link href="/audit" className="rounded-xl border border-slate-200 p-4 text-sm font-semibold text-ink transition hover:border-emerald">Jejak audit →</Link>
          <Link href="/delete-account" className="rounded-xl border border-danger/20 bg-danger/5 p-4 text-sm font-semibold text-danger transition hover:bg-danger/10">Ajukan penghapusan akun →</Link>
        </div>
        <p className="mt-4 text-xs text-ink-secondary">
          Integrasi bank, dompet digital, dan OAuth saat ini <strong>belum tersedia</strong>. Tidak ada konektivitas eksternal yang ditampilkan sebagai aktif.
        </p>
      </section>

      <section className="nv-card flex items-center gap-3 p-5">
        <Trash2 className="h-5 w-5 shrink-0 text-ink-secondary" />
        <p className="text-xs leading-relaxed text-ink-secondary">
          Kebijakan retensi dan tata kelola cadangan tersedia dalam dokumentasi teknis. Penghapusan akun mengikuti alur konfirmasi eksplisit dan periode tunggu.
        </p>
      </section>
    </div>
  );
}
