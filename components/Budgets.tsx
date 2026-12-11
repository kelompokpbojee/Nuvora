"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { BellRing, History, Plus, Target } from "lucide-react";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { formatIDR } from "@/lib/money";
import { useToast } from "@/components/Toast";
import type { Budget } from "@/types/domain";

interface Progress {
  budget: Budget;
  spent: number;
  remaining: number;
  usedPercent: number | null;
  status: "safe" | "warning" | "danger" | "exceeded";
}

function periodBounds(filter: "month" | "week" | "all", today: string) {
  if (filter === "all") return null;
  if (filter === "month") {
    const [y, m] = today.split("-").map(Number);
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return {
      start: `${y}-${String(m).padStart(2, "0")}-01`,
      end: `${y}-${String(m).padStart(2, "0")}-${String(last).padStart(2, "0")}`,
    };
  }
  const base = new Date(`${today}T12:00:00+07:00`);
  const daysFromMonday = (base.getUTCDay() + 6) % 7;
  const fmt = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
  const monday = new Date(base.getTime() - daysFromMonday * 86_400_000);
  const sunday = new Date(monday.getTime() + 6 * 86_400_000);
  return { start: fmt(monday), end: fmt(sunday) };
}

function alertLabel(item: Progress): string | null {
  const pct = item.usedPercent ?? 0;
  if (pct >= 100 && item.budget.alert100) return "Ambang 100% terlampaui";
  if (pct >= 80 && item.budget.alert80) return "Peringatan 80%";
  if (pct >= 50 && item.budget.alert50) return "Peringatan 50%";
  return null;
}

export function BudgetsPage() {
  const [items, setItems] = useState<Progress[] | null>(null);
  const [history, setHistory] = useState<Progress[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState<"month" | "week" | "all">("month");
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

  const load = useCallback(() => {
    Promise.all([
      fetch("/api/budgets").then((r) => r.json()),
      fetch("/api/dashboard").then((r) => r.json()),
      fetch("/api/budgets/history").then((r) => r.json()),
    ]).then(([b, d, h]) => {
      if (!Array.isArray(b.budgets)) throw new Error("Gagal memuat anggaran.");
      const map = new Map<string, Progress>((d.budgets ?? []).map((p: Progress) => [p.budget.id, p]));
      setItems(b.budgets.map((budget: Budget) => map.get(budget.id) ?? {
        budget, spent: 0, remaining: budget.amount, usedPercent: 0, status: "safe" as const,
      }));
      setHistory(h.history ?? []);
    }).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!items) return <LoadingState label="Memuat anggaran..." />;

  const bounds = periodBounds(period, today);
  const visible = bounds
    ? items.filter((i) => i.budget.startDate <= bounds.end && i.budget.endDate >= bounds.start)
    : items;
  const totalAmount = visible.reduce((s, i) => s + i.budget.amount, 0);
  const totalSpent = visible.reduce((s, i) => s + i.spent, 0);
  const totalRemaining = visible.reduce((s, i) => s + Math.max(0, i.remaining), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald">Pengendalian</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Anggaran</h1>
          <p className="mt-1.5 text-sm text-ink-secondary">Tetapkan batas dan pantau penggunaan secara real-time.</p>
        </div>
        <Link href="/budgets/new" className="nv-btn-primary text-sm"><Plus className="h-4 w-4" /> Buat anggaran</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {[
          { label: "Total anggaran", value: totalAmount, tone: "text-navy" },
          { label: "Total terpakai", value: totalSpent, tone: "text-warning" },
          { label: "Total sisa", value: totalRemaining, tone: "text-emerald" },
        ].map((s) => (
          <div key={s.label} className="nv-card p-4 sm:p-5">
            <p className="text-xs font-semibold text-ink-secondary">{s.label}</p>
            <p className={clsx("mt-2 text-lg font-extrabold sm:text-xl", s.tone)}>{formatIDR(s.value)}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-ink-secondary">Periode:</span>
        {([["month", "Bulan ini"], ["week", "Minggu ini"], ["all", "Semua"]] as const).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setPeriod(value)}
            className={clsx("rounded-full px-3 py-1.5 text-xs font-semibold transition",
              period === value ? "bg-navy text-white" : "bg-slate-100 text-ink-secondary hover:bg-slate-200")}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title="Belum ada anggaran pada periode ini"
          description="Coba pilih periode lain atau buat anggaran baru untuk mengendalikan pengeluaranmu."
          icon={<Target className="h-6 w-6" />}
          action={<Link href="/budgets/new" className="nv-btn-primary text-sm"><Plus className="h-4 w-4" /> Buat anggaran pertama</Link>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {visible.map((item) => {
            const pct = Math.min(item.usedPercent ?? 0, 100);
            const alert = alertLabel(item);
            return (
              <Link href={`/budgets/${item.budget.id}`} key={item.budget.id} className="nv-card block p-5 transition hover:border-emerald/40">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-navy">{item.budget.name}</h2>
                    <p className="text-xs text-ink-secondary">{item.budget.period === "monthly" ? "Bulanan" : item.budget.period === "weekly" ? "Mingguan" : "Periode khusus"} · {item.budget.startDate} — {item.budget.endDate}</p>
                  </div>
                  <span className={clsx("nv-chip", {
                    "bg-emerald-light text-emerald-dark": item.status === "safe",
                    "bg-warning/10 text-warning": item.status === "warning",
                    "bg-danger/10 text-danger": item.status === "danger" || item.status === "exceeded",
                  })}>{item.usedPercent ?? 0}%</span>
                </div>
                <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className={clsx("h-full rounded-full transition-all", item.status === "exceeded" ? "bg-danger" : item.status === "danger" ? "bg-warning" : "bg-emerald")} style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-3 flex items-center justify-between text-sm">
                  <span className="text-ink-secondary">Terpakai <strong className="text-ink">{formatIDR(item.spent)}</strong></span>
                  <span className="font-semibold text-navy">Sisa {formatIDR(Math.max(0, item.remaining))}</span>
                </div>
                {alert ? (
                  <p className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold text-warning"><BellRing className="h-3.5 w-3.5" /> {alert}</p>
                ) : (
                  <p className="mt-3 text-[11px] text-ink-secondary">Belum ada ambang peringatan yang terlampaui.</p>
                )}
              </Link>
            );
          })}
        </div>
      )}

      <section className="nv-card p-5">
        <h2 className="flex items-center gap-2 font-bold text-navy"><History className="h-5 w-5 text-emerald" /> Kinerja historis</h2>
        <p className="mt-1 text-xs text-ink-secondary">Realisasi anggaran yang sudah diarsipkan, dihitung dari transaksi pada periode masing-masing.</p>
        {history.length === 0 ? (
          <p className="mt-4 text-sm text-ink-secondary">Belum ada anggaran arsip.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {history.map((h) => (
              <li key={h.budget.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">{h.budget.name}</span>
                  <span className="block text-[11px] text-ink-secondary">{h.budget.startDate} — {h.budget.endDate}</span>
                </span>
                <span className="text-xs text-ink-secondary">{formatIDR(h.spent)} / {formatIDR(h.budget.amount)}</span>
                <span className={clsx("nv-chip", h.status === "exceeded" ? "bg-danger/10 text-danger" : "bg-slate-100 text-ink-secondary")}>{h.usedPercent ?? 0}%</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function BudgetForm() {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const [form, setForm] = useState({
    name: "", amount: "", period: "monthly", startDate: today, endDate: "", categoryId: "", alert50: true, alert80: true, alert100: true,
  });

  useEffect(() => {
    fetch("/api/categories").then((r) => r.json()).then((b) => setCategories((b.categories ?? []).filter((c: { kind: string }) => c.kind === "expense" || c.kind === "both")));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, categoryId: form.categoryId || null }),
    });
    const body = await res.json();
    if (res.ok) {
      toast("Anggaran berhasil dibuat.");
      router.push("/budgets");
      router.refresh();
    } else {
      setError(body.error ?? "Gagal membuat anggaran.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link href="/budgets" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke anggaran</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Buat anggaran</h1>
      </div>
      {error && <ErrorState message={error} compact />}
      <form onSubmit={submit} className="nv-card space-y-5 p-6">
        <div>
          <label className="nv-label" htmlFor="name">Nama anggaran</label>
          <input id="name" className="nv-input" required minLength={2} placeholder="Contoh: Makan bulanan" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        </div>
        <div>
          <label className="nv-label" htmlFor="amount">Nominal (Rp)</label>
          <input id="amount" className="nv-input text-xl font-bold" inputMode="numeric" required placeholder="0" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="nv-label" htmlFor="period">Periode</label>
            <select id="period" className="nv-input" value={form.period} onChange={(e) => setForm((f) => ({ ...f, period: e.target.value }))}>
              <option value="weekly">Mingguan</option>
              <option value="monthly">Bulanan</option>
              <option value="custom">Khusus</option>
            </select>
          </div>
          <div>
            <label className="nv-label" htmlFor="category">Kategori (opsional)</label>
            <select id="category" className="nv-input" value={form.categoryId} onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}>
              <option value="">Semua kategori</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="nv-label" htmlFor="start">Mulai</label>
            <input id="start" type="date" className="nv-input" required value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
          </div>
          <div>
            <label className="nv-label" htmlFor="end">Berakhir</label>
            <input id="end" type="date" className="nv-input" required value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
          </div>
        </div>
        <fieldset>
          <legend className="nv-label">Peringatan</legend>
          <div className="flex flex-wrap gap-4">
            {([["alert50", "50%"], ["alert80", "80%"], ["alert100", "100%"]] as const).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm text-ink">
                <input type="checkbox" className="h-4 w-4 accent-emerald" checked={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <Button type="submit" fullWidth loading={loading}>Buat anggaran</Button>
      </form>
    </div>
  );
}
