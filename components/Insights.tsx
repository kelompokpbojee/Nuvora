"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, BrainCircuit, CalendarClock, Info, Lightbulb, Target, TrendingUp, WalletCards } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { formatCompactIDR, formatIDR } from "@/lib/money";

interface InsightsData {
  range: { start: string; end: string; label: string };
  summary: { totalIncome: number; totalExpense: number; netCashFlow: number };
  categoryBreakdown: Array<{ categoryId: string | null; categoryName: string; color: string; amount: number }>;
  trend: Array<{ key: string; label: string; income: number; expense: number }>;
}

interface DeepInsights {
  hasData: boolean;
  weekly: Array<{ key: string; label: string; income: number; expense: number }>;
  unusual: Array<{ id: string; description: string; amount: number; reason: string; ratio: number | null }>;
  recurring: {
    count: number;
    monthlyTotal: number;
    items: Array<{ description: string; amount: number; frequency: string; nextRunDate: string }>;
  };
  budget: { count: number; total: number; spent: number; remaining: number; overCount: number };
  savings: string[];
}

export function InsightsPage() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [extra, setExtra] = useState<DeepInsights | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => {
    Promise.all([
      fetch("/api/dashboard").then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "Gagal memuat wawasan.");
        return body as InsightsData;
      }),
      fetch("/api/insights").then((r) => r.json() as Promise<DeepInsights>),
    ])
      .then(([dashboard, insights]) => {
        setData(dashboard);
        setExtra(insights);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const insights = useMemo(() => {
    if (!data) return [];
    const out: Array<{ title: string; body: string }> = [];
    if (data.categoryBreakdown.length > 0) {
      const top = data.categoryBreakdown[0];
      const pct = data.summary.totalExpense > 0
        ? Math.round((top.amount / data.summary.totalExpense) * 100)
        : 0;
      out.push({
        title: "Kategori terbesar",
        body: `${top.categoryName} menyumbang ${pct}% dari total pengeluaran periode ini (${formatIDR(top.amount)}).`,
      });
    }
    if (data.summary.netCashFlow > 0) {
      out.push({ title: "Arus kas sehat", body: `Pemasukan melebihi pengeluaran sebesar ${formatIDR(data.summary.netCashFlow)} pada periode ini.` });
    } else if (data.summary.netCashFlow < 0) {
      out.push({ title: "Perlu perhatian", body: `Pengeluaran melebihi pemasukan sebesar ${formatIDR(Math.abs(data.summary.netCashFlow))} pada periode ini.` });
    }
    if (data.trend.length >= 2) {
      const last = data.trend[data.trend.length - 1].expense;
      const prev = data.trend[data.trend.length - 2].expense;
      if (prev > 0) {
        const delta = Math.round(((last - prev) / prev) * 100);
        if (Math.abs(delta) >= 10) {
          out.push({
            title: delta > 0 ? "Pengeluaran meningkat" : "Pengeluaran menurun",
            body: `${delta > 0 ? "Naik" : "Turun"} ${Math.abs(delta)}% dibanding bulan sebelumnya. Bandingkan dengan anggaranmu.`,
          });
        }
      }
    }
    return out;
  }, [data]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!data) return <LoadingState label="Menganalisis catatan keuanganmu..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald">Intelijen keuangan</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Wawasan</h1>
          <p className="mt-1.5 text-sm text-ink-secondary">Periode {data.range.label} · {data.range.start} — {data.range.end}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/goals" className="nv-btn-secondary text-sm">Target Tabungan</Link>
          <Link href="/ai" className="nv-btn-primary text-sm"><BrainCircuit className="h-4 w-4" /> Tanya AI</Link>
        </div>
      </div>

      {data.summary.totalExpense === 0 && data.summary.totalIncome === 0 ? (
        <EmptyState
          title="Wawasan belum tersedia"
          description="Wawasan dihitung dari catatan transaksi nyata. Mulai catat pemasukan dan pengeluaran untuk melihat tren yang dapat diandalkan."
          icon={<TrendingUp className="h-6 w-6" />}
          action={<Link href="/transactions/new/expense" className="nv-btn-primary text-sm">Tambah transaksi pertama</Link>}
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: "Pemasukan", value: data.summary.totalIncome, color: "text-emerald" },
              { label: "Pengeluaran", value: data.summary.totalExpense, color: "text-danger" },
              { label: "Arus kas bersih", value: data.summary.netCashFlow, color: "text-navy" },
            ].map((s) => (
              <div key={s.label} className="nv-card p-5">
                <p className="text-xs font-semibold text-ink-secondary">{s.label}</p>
                <p className={`mt-2 text-xl font-extrabold ${s.color}`}>{formatIDR(s.value)}</p>
              </div>
            ))}
          </div>

          <section className="nv-card p-5">
            <h2 className="font-bold text-navy">Perbandingan bulanan</h2>
            <p className="mt-1 text-xs text-ink-secondary">Pemasukan vs pengeluaran, tiga bulan terakhir.</p>
            <div className="mt-5 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.trend} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF2F6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#718096" }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={formatCompactIDR} tick={{ fontSize: 11, fill: "#718096" }} axisLine={false} tickLine={false} width={60} />
                  <Tooltip formatter={(v) => formatIDR(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                  <Bar dataKey="income" name="Pemasukan" fill="#142B45" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expense" name="Pengeluaran" fill="#20B486" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="nv-card p-5">
            <h2 className="flex items-center gap-2 font-bold text-navy"><CalendarClock className="h-5 w-5 text-emerald" /> Perbandingan mingguan</h2>
            <p className="mt-1 text-xs text-ink-secondary">Tujuh minggu terakhir, Senin–Minggu (Asia/Jakarta).</p>
            {extra && extra.weekly.length > 0 ? (
              <div className="mt-5 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={extra.weekly} margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF2F6" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#718096" }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={formatCompactIDR} tick={{ fontSize: 11, fill: "#718096" }} axisLine={false} tickLine={false} width={60} />
                    <Tooltip formatter={(v) => formatIDR(Number(v))} contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="expense" name="Pengeluaran" fill="#20B486" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="mt-3 text-sm text-ink-secondary">Data mingguan belum tersedia.</p>
            )}
          </section>

          <section className="nv-card p-5">
            <h2 className="font-bold text-navy">Pengeluaran berdasarkan kategori</h2>
            <div className="mt-4 space-y-4">
              {data.categoryBreakdown.map((slice) => {
                const pct = data.summary.totalExpense > 0 ? (slice.amount / data.summary.totalExpense) * 100 : 0;
                return (
                  <div key={slice.categoryId ?? "none"}>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 font-semibold text-ink">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: slice.color }} />
                        {slice.categoryName}
                      </span>
                      <span className="text-ink-secondary">{formatIDR(slice.amount)} · {pct.toFixed(1)}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: slice.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <section className="nv-card p-5">
              <h2 className="flex items-center gap-2 font-bold text-navy"><AlertTriangle className="h-5 w-5 text-warning" /> Pengeluaran tidak biasa</h2>
              {!extra || extra.unusual.length === 0 ? (
                <p className="mt-3 text-sm text-ink-secondary">Tidak ada pengeluaran yang menyimpang lebih dari 2x rata-rata kategori.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {extra.unusual.map((u) => (
                    <li key={u.id} className="rounded-xl bg-warning/5 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink">{u.description}</span>
                        <span className="shrink-0 text-sm font-bold text-warning">{formatIDR(u.amount)}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-ink-secondary">{u.reason}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="nv-card p-5">
              <h2 className="flex items-center gap-2 font-bold text-navy"><WalletCards className="h-5 w-5 text-emerald" /> Pengeluaran berulang</h2>
              {!extra || extra.recurring.count === 0 ? (
                <p className="mt-3 text-sm text-ink-secondary">Belum ada jadwal berulang aktif.</p>
              ) : (
                <>
                  <p className="mt-2 text-xs text-ink-secondary">{extra.recurring.count} jadwal aktif · komitmen bulanan</p>
                  <p className="mt-1 text-2xl font-extrabold text-navy">{formatIDR(extra.recurring.monthlyTotal)}</p>
                  <ul className="mt-3 space-y-2">
                    {extra.recurring.items.map((r) => (
                      <li key={r.description} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate text-ink">{r.description}</span>
                        <span className="shrink-0 text-ink-secondary">{formatIDR(r.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            <section className="nv-card p-5">
              <h2 className="flex items-center gap-2 font-bold text-navy"><Target className="h-5 w-5 text-emerald" /> Kinerja anggaran</h2>
              {!extra || extra.budget.count === 0 ? (
                <p className="mt-3 text-sm text-ink-secondary">Belum ada anggaran aktif.</p>
              ) : (
                <>
                  <p className="mt-2 text-xs text-ink-secondary">{extra.budget.count} anggaran aktif · {extra.budget.overCount} mendekati/melebihi batas</p>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                    <div><p className="text-ink-secondary">Total</p><p className="font-bold text-ink">{formatCompactIDR(extra.budget.total)}</p></div>
                    <div><p className="text-ink-secondary">Terpakai</p><p className="font-bold text-warning">{formatCompactIDR(extra.budget.spent)}</p></div>
                    <div><p className="text-ink-secondary">Sisa</p><p className="font-bold text-emerald">{formatCompactIDR(extra.budget.remaining)}</p></div>
                  </div>
                </>
              )}
            </section>

            <section className="nv-card p-5">
              <h2 className="flex items-center gap-2 font-bold text-navy"><Lightbulb className="h-5 w-5 text-warning" /> Peluang penghematan</h2>
              {!extra || extra.savings.length === 0 ? (
                <p className="mt-3 text-sm text-ink-secondary">Mulai catat transaksi untuk melihat saran yang dapat dijelaskan.</p>
              ) : (
                <ul className="mt-3 space-y-3">
                  {extra.savings.map((s, i) => (
                    <li key={i} className="flex gap-2 text-sm leading-relaxed text-ink-secondary">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald" />
                      {s}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section>
            <h2 className="mb-3 flex items-center gap-2 font-bold text-navy"><BrainCircuit className="h-5 w-5 text-emerald" /> Wawasan otomatis</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {insights.map((insight, i) => (
                <div key={i} className="nv-card p-5">
                  <p className="text-sm font-bold text-navy">{insight.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{insight.body}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-ink-secondary">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Wawasan ini menggunakan perhitungan deterministik dari catatan transaksi selesai. Transfer internal dan transaksi yang dibatalkan tidak dihitung. Jika data masih sedikit, tren belum dapat diandalkan.
            </p>
          </section>

          <section className="nv-card p-5">
            <h2 className="font-bold text-navy">Laporan lengkap (CSV / PDF)</h2>
            <p className="mt-1 text-xs text-ink-secondary">Dihasilkan dari data aktual, mencantumkan periode, mata uang, dan waktu pembuatan. File tidak disimpan permanen di server.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {([
                ["monthly", "Bulanan"], ["annual", "Tahunan"], ["category", "Kategori"],
                ["account", "Akun"], ["budget", "Anggaran"], ["recurring", "Berulang"], ["savings", "Tabungan"],
              ] as const).map(([kind, label]) => (
                <span key={kind} className="inline-flex overflow-hidden rounded-lg border border-slate-200">
                  <a className="px-3 py-2 text-xs font-semibold text-ink hover:bg-slate-50" href={`/api/reports?kind=${kind}&format=csv`}>{label} .CSV</a>
                  <a className="border-l border-slate-200 px-3 py-2 text-xs font-semibold text-emerald hover:bg-emerald-light" href={`/api/reports?kind=${kind}&format=pdf`}>PDF</a>
                </span>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
