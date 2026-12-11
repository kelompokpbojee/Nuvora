"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CreditCard,
  Eye,
  EyeOff,
  Plus,
  ReceiptText,
  ScanLine,
  Send,
  Sparkles,
  TrendingDown,
  Wallet,
} from "lucide-react";
import clsx from "clsx";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { AccountTypeIcon } from "@/components/AccountTypeIcon";
import { formatCompactIDR, formatIDR } from "@/lib/money";
import { useToast } from "@/components/Toast";

export interface DashboardData {
  range: { start: string; end: string; label: string };
  summary: {
    totalBalance: number;
    totalIncome: number;
    totalExpense: number;
    netCashFlow: number;
    remainingBudget: number;
    periodLabel: string;
    periodStart: string;
    periodEnd: string;
    accountCount: number;
    transactionCount: number;
  };
  accounts: Array<{
    id: string;
    name: string;
    type: "cash" | "bank" | "ewallet" | "savings" | "custom";
    balanceSource: string;
    balance: number;
  }>;
  budgets: Array<{
    budget: { id: string; name: string; amount: number };
    spent: number;
    remaining: number;
    usedPercent: number | null;
    status: "safe" | "warning" | "danger" | "exceeded";
  }>;
  categoryBreakdown: Array<{
    categoryId: string | null;
    categoryName: string;
    color: string;
    amount: number;
  }>;
  trend: Array<{ key: string; label: string; income: number; expense: number }>;
  recentTransactions: Array<{
    id: string;
    description: string;
    amount: number;
    type: "income" | "expense";
    occurredAt: string;
    categoryId: string | null;
    status: string;
  }>;
  upcoming: Array<{ kind: string; label: string; date: string }>;
  alerts: Array<{ id: string; kind: string; title: string; body: string | null }>;
  balanceHidden: boolean;
}

function Stat({
  label,
  value,
  icon: Icon,
  tone,
  hidden,
}: {
  label: string;
  value: number;
  icon: typeof Wallet;
  tone: "navy" | "emerald" | "danger" | "warning";
  hidden: boolean;
}) {
  const tones = {
    navy: "bg-navy/5 text-navy",
    emerald: "bg-emerald-light text-emerald-dark",
    danger: "bg-danger/10 text-danger",
    warning: "bg-warning/10 text-warning",
  };
  return (
    <div className="nv-card p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink-secondary">{label}</span>
        <span className={clsx("flex h-8 w-8 items-center justify-center rounded-lg", tones[tone])}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 truncate text-lg font-extrabold tracking-tight text-navy sm:text-xl">
        {hidden ? "Rp ••••••" : formatIDR(value)}
      </p>
    </div>
  );
}

export function Dashboard() {
  const toast = useToast();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [hidden, setHidden] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fetch("/api/dashboard")
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "Gagal memuat dasbor.");
        return body as DashboardData;
      })
      .then((body) => {
        setData(body);
        setHidden(body.balanceHidden);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleHidden() {
    const next = !hidden;
    setHidden(next);
    try {
      await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ balanceHidden: next }),
      });
    } catch {
      toast("Gagal menyimpan preferensi saldo.", "error");
    }
  }

  if (loading && !data) return <LoadingState label="Menyiapkan ringkasan keuanganmu..." />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;
  if (!data) return null;

  const { summary } = data;
  const pieData = data.categoryBreakdown.slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald">Dasbor</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">
            Ringkasan keuanganmu
          </h1>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Periode {data.range.label} · {data.range.start} — {data.range.end}
          </p>
        </div>
        <button
          type="button"
          onClick={toggleHidden}
          className="nv-btn-secondary text-xs"
          aria-label={hidden ? "Tampilkan saldo" : "Sembunyikan saldo"}
        >
          {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          {hidden ? "Tampilkan" : "Sembunyikan"}
        </button>
      </div>

      <div className="nv-card overflow-hidden bg-navy p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-mint/80">Total saldo tercatat</p>
            <p className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              {hidden ? "Rp ••••••••" : formatIDR(summary.totalBalance)}
            </p>
            <p className="mt-2 text-xs text-mint/60">
              {summary.accountCount} akun · {summary.transactionCount} transaksi periode ini
            </p>
          </div>
          <span className="nv-chip bg-white/10 text-mint">
            <Sparkles className="h-3.5 w-3.5" /> Tercatat
          </span>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/transactions/new/expense" className="nv-btn bg-mint text-navy hover:bg-white">
            <Plus className="h-4 w-4" /> Pengeluaran
          </Link>
          <Link href="/transactions/new/income" className="nv-btn border border-white/20 text-white hover:bg-white/10">
            <Plus className="h-4 w-4" /> Pemasukan
          </Link>
          <Link href="/accounts" className="nv-btn border border-white/20 text-white hover:bg-white/10">
            <CreditCard className="h-4 w-4" /> Akun
          </Link>
          <Link href="/transfers/new" className="nv-btn border border-white/20 text-white hover:bg-white/10">
            <Send className="h-4 w-4" /> Transfer
          </Link>
          <button
            type="button"
            disabled
            title="Pindai struk memerlukan integrasi OCR"
            className="nv-btn cursor-not-allowed border border-white/10 text-white/60 opacity-70"
          >
            <ScanLine className="h-4 w-4" /> Pindai Struk
            <span className="ml-1 rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide">Integrasi Diperlukan</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pemasukan" value={summary.totalIncome} icon={ArrowDownLeft} tone="emerald" hidden={hidden} />
        <Stat label="Pengeluaran" value={summary.totalExpense} icon={ArrowUpRight} tone="danger" hidden={hidden} />
        <Stat label="Arus kas bersih" value={summary.netCashFlow} icon={TrendingDown} tone="navy" hidden={hidden} />
        <Stat label="Sisa anggaran" value={summary.remainingBudget} icon={Wallet} tone="warning" hidden={hidden} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="nv-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy">Tren pengeluaran</h2>
            <span className="text-xs text-ink-secondary">3 bulan terakhir</span>
          </div>
          {data.trend.every((p) => p.income === 0 && p.expense === 0) ? (
            <EmptyState title="Belum ada tren" description="Tren akan muncul setelah kamu mencatat transaksi." />
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.trend} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#20B486" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#20B486" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF2F6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#718096" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => formatCompactIDR(v)} tick={{ fontSize: 11, fill: "#718096" }} axisLine={false} tickLine={false} width={60} />
                  <Tooltip formatter={(v) => formatIDR(Number(v))} contentStyle={{ borderRadius: 12, border: "1px solid #E2E8F0", fontSize: 12 }} />
                  <Area type="monotone" dataKey="expense" name="Pengeluaran" stroke="#20B486" strokeWidth={2.5} fill="url(#expenseFill)" />
                  <Area type="monotone" dataKey="income" name="Pemasukan" stroke="#142B45" strokeWidth={2} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="nv-card p-5">
          <h2 className="mb-4 font-bold text-navy">Pengeluaran per kategori</h2>
          {pieData.length === 0 ? (
            <EmptyState title="Belum ada data" description="Kategori pengeluaranmu akan tampil di sini." />
          ) : (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="amount" nameKey="categoryName" innerRadius={45} outerRadius={70} paddingAngle={3} stroke="none">
                      {pieData.map((entry) => <Cell key={entry.categoryId ?? "none"} fill={entry.color} />)}
                    </Pie>
                    <Tooltip formatter={(v) => formatIDR(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-2">
                {pieData.slice(0, 4).map((slice) => (
                  <li key={slice.categoryId ?? "none"} className="flex items-center justify-between gap-3 text-xs">
                    <span className="flex min-w-0 items-center gap-2 text-ink-secondary">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} />
                      <span className="truncate">{slice.categoryName}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-ink">{hidden ? "•••" : formatCompactIDR(slice.amount)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="nv-card p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold text-navy">Transaksi terbaru</h2>
            <Link href="/transactions" className="flex items-center gap-1 text-xs font-semibold text-emerald hover:underline">
              Lihat semua <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {data.recentTransactions.length === 0 ? (
            <EmptyState
              title="Belum ada transaksi"
              description="Mulai dengan mencatat pengeluaran pertamamu agar dasbor ini bermakna."
              action={<Link href="/transactions/new/expense" className="nv-btn-primary text-xs"><Plus className="h-4 w-4" /> Tambah transaksi</Link>}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.recentTransactions.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-3">
                  <span className={clsx("flex h-9 w-9 shrink-0 items-center justify-center rounded-xl", t.type === "income" ? "bg-emerald-light text-emerald" : "bg-slate-100 text-navy")}>
                    {t.type === "income" ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{t.description}</p>
                    <p className="text-[11px] text-ink-secondary">
                      {new Date(t.occurredAt).toLocaleDateString("id-ID", { day: "2-digit", month: "short", timeZone: "Asia/Jakarta" })}
                      {t.status !== "completed" && ` · ${t.status}`}
                    </p>
                  </div>
                  <span className={clsx("shrink-0 text-sm font-bold", t.type === "income" ? "text-emerald" : "text-ink")}>
                    {t.type === "income" ? "+" : "-"}{hidden ? "•••" : formatIDR(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-5">
          <section className="nv-card p-5">
            <h2 className="mb-3 font-bold text-navy">Ringkasan akun</h2>
            {data.accounts.length === 0 ? (
              <EmptyState title="Belum ada akun" description="Buat akun pertama untuk mulai mencatat." action={<Link href="/accounts/new" className="nv-btn-primary text-xs">Tambah akun</Link>} />
            ) : (
              <ul className="space-y-3">
                {data.accounts.slice(0, 4).map((a) => (
                  <li key={a.id} className="flex items-center gap-3">
                    <AccountTypeIcon type={a.type} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{a.name}</span>
                      <span className="block text-[10px] uppercase tracking-wide text-ink-secondary">
                        {a.balanceSource === "provider_verified" ? "Terverifikasi" : a.balanceSource === "imported" ? "Diimpor" : "Tercatat"}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-bold text-navy">{hidden ? "•••" : formatCompactIDR(a.balance)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="nv-card p-5">
            <h2 className="mb-3 font-bold text-navy">Anggaran aktif</h2>
            {data.budgets.length === 0 ? (
              <p className="text-sm text-ink-secondary">Belum ada anggaran. <Link href="/budgets/new" className="font-semibold text-emerald hover:underline">Buat sekarang</Link>.</p>
            ) : (
              <ul className="space-y-4">
                {data.budgets.slice(0, 3).map((b) => {
                  const pct = Math.min(b.usedPercent ?? 0, 100);
                  return (
                    <li key={b.budget.id}>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="font-semibold text-ink">{b.budget.name}</span>
                        <span className="font-semibold text-ink-secondary">{b.usedPercent ?? 0}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className={clsx("h-full rounded-full transition-all", b.status === "exceeded" ? "bg-danger" : b.status === "danger" ? "bg-warning" : "bg-emerald")} style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-1 text-[11px] text-ink-secondary">
                        Sisa {hidden ? "•••" : formatIDR(Math.max(0, b.remaining))}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="nv-card p-5">
            <h2 className="mb-3 font-bold text-navy">Akan datang</h2>
            {data.upcoming.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-ink-secondary">
                <ReceiptText className="h-4 w-4" /> Tidak ada dalam 30 hari ke depan.
              </div>
            ) : (
              <ul className="space-y-2">
                {data.upcoming.map((u, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex min-w-0 items-center gap-2 text-ink">
                      {u.kind === "recurring" ? <Send className="h-3.5 w-3.5 shrink-0 text-emerald" /> : <ReceiptText className="h-3.5 w-3.5 shrink-0 text-warning" />}
                      <span className="truncate">{u.label}</span>
                    </span>
                    <span className="shrink-0 text-ink-secondary">{u.date}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="nv-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold text-navy">Peringatan</h2>
              <Link href="/notifications" className="text-xs font-semibold text-emerald hover:underline">Lihat semua</Link>
            </div>
            {!data.alerts || data.alerts.length === 0 ? (
              <p className="text-sm text-ink-secondary">Tidak ada peringatan baru.</p>
            ) : (
              <ul className="space-y-3">
                {data.alerts.map((alert) => (
                  <li key={alert.id} className="rounded-xl bg-slate-50 p-3">
                    <p className="text-xs font-semibold text-ink">{alert.title}</p>
                    {alert.body && <p className="mt-1 text-[11px] leading-relaxed text-ink-secondary">{alert.body}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
