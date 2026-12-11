"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Archive, Save } from "lucide-react";
import { Button } from "@/components/Button";
import { ErrorState, LoadingState } from "@/components/States";
import { formatIDR } from "@/lib/money";
import { useToast } from "@/components/Toast";
import type { Budget } from "@/types/domain";

interface Progress {
  budget: Budget;
  spent: number;
  remaining: number;
  usedPercent: number | null;
  status: string;
}

export function BudgetDetail({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: "", amount: "", startDate: "", endDate: "" });

  const load = useCallback(() => {
    Promise.all([
      fetch(`/api/budgets/${id}`).then((r) => r.json()),
      fetch("/api/dashboard").then((r) => r.json()),
    ]).then(([b, d]) => {
      if (!b.budget) throw new Error("Anggaran tidak ditemukan.");
      const budget = b.budget as Budget;
      const p = (d.budgets as Progress[] | undefined)?.find((x) => x.budget.id === id);
      setProgress(p ?? { budget, spent: 0, remaining: budget.amount, usedPercent: 0, status: "safe" });
      setForm({
        name: budget.name,
        amount: String(budget.amount),
        startDate: budget.startDate,
        endDate: budget.endDate,
      });
    }).catch((e: Error) => setError(e.message));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await fetch(`/api/budgets/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) { toast("Anggaran diperbarui."); load(); }
    else toast("Gagal memperbarui anggaran.", "error");
    setSaving(false);
  }

  async function archive() {
    if (!confirm("Arsipkan anggaran ini?")) return;
    const res = await fetch(`/api/budgets/${id}`, { method: "DELETE" });
    if (res.ok) { toast("Anggaran diarsipkan."); router.push("/budgets"); router.refresh(); }
  }

  if (error) return <ErrorState message={error} />;
  if (!progress) return <LoadingState />;

  const pct = Math.min(progress.usedPercent ?? 0, 100);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/budgets" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke anggaran</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Detail anggaran</h1>
      </div>

      <section className="nv-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-navy">{progress.budget.name}</h2>
            <p className="mt-1 text-sm text-ink-secondary">{progress.budget.startDate} — {progress.budget.endDate}</p>
          </div>
          <span className={clsx("nv-chip", progress.status === "exceeded" || progress.status === "danger" ? "bg-danger/10 text-danger" : progress.status === "warning" ? "bg-warning/10 text-warning" : "bg-emerald-light text-emerald-dark")}>
            {progress.usedPercent ?? 0}%
          </span>
        </div>
        <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
          <div className={clsx("h-full rounded-full", progress.status === "exceeded" ? "bg-danger" : progress.status === "danger" ? "bg-warning" : "bg-emerald")} style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div><p className="text-xs text-ink-secondary">Anggaran</p><p className="mt-1 font-bold text-navy">{formatIDR(progress.budget.amount)}</p></div>
          <div><p className="text-xs text-ink-secondary">Terpakai</p><p className="mt-1 font-bold text-ink">{formatIDR(progress.spent)}</p></div>
          <div><p className="text-xs text-ink-secondary">Sisa</p><p className="mt-1 font-bold text-emerald">{formatIDR(progress.remaining)}</p></div>
        </div>
        <p className="mt-4 text-[11px] leading-relaxed text-ink-secondary">
          Dihitung dari transaksi pengeluaran berstatus selesai dalam periode ini. Transfer internal dan transaksi dibatalkan tidak dihitung. Anggaran dihitung ulang otomatis saat transaksi diubah atau dikembalikan dananya.
        </p>
      </section>

      <form onSubmit={save} className="nv-card space-y-4 p-6">
        <h2 className="font-bold text-navy">Ubah anggaran</h2>
        <div>
          <label className="nv-label" htmlFor="name">Nama</label>
          <input id="name" className="nv-input" required value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        </div>
        <div>
          <label className="nv-label" htmlFor="amount">Nominal (Rp)</label>
          <input id="amount" className="nv-input" inputMode="numeric" required value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="nv-label" htmlFor="start">Mulai</label><input id="start" type="date" className="nv-input" required value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} /></div>
          <div><label className="nv-label" htmlFor="end">Berakhir</label><input id="end" type="date" className="nv-input" required value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} /></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={saving}><Save className="h-4 w-4" /> Simpan</Button>
          <Button type="button" variant="secondary" onClick={archive}><Archive className="h-4 w-4" /> Arsipkan</Button>
        </div>
      </form>
    </div>
  );
}
