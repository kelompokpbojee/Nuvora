"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  CalendarClock,
  CheckCircle2,
  CircleSlash,
  FileSpreadsheet,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  WandSparkles,
} from "lucide-react";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { formatIDR } from "@/lib/money";
import { useToast } from "@/components/Toast";

interface Category { id: string; name: string }
interface Rule {
  id: string; name: string; pattern: string; matchType: string;
  categoryId: string; categoryName: string; priority: number;
  isActive: boolean; source: string;
}
interface Batch {
  id: string; filename: string; status: string; totalRows: number;
  importedRows: number; skippedRows: number; createdAt: string;
}
interface Recurring {
  id: string; description: string; amount: number; type: "income" | "expense";
  frequency: string; nextRunDate: string; categoryName: string;
  isPaused: boolean; isCancelled: boolean;
}
interface Log {
  id: string; scheduledFor: string; status: string; recurringId: string;
}

/* ------------------------------------------------------------------ rules */

export function RulesPage() {
  const toast = useToast();
  const [rules, setRules] = useState<Rule[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "", pattern: "", matchType: "contains", categoryId: "", priority: "100",
  });

  const load = useCallback(() => {
    Promise.all([
      fetch("/api/rules").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
    ]).then(([a, b]) => {
      setRules(a.rules ?? []);
      setCategories(b.categories ?? []);
      setForm((f) => ({ ...f, categoryId: f.categoryId || (b.categories?.[0]?.id ?? "") }));
    }).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function toggle(rule: Rule) {
    const res = await fetch(`/api/rules/${rule.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !rule.isActive }),
    });
    if (res.ok) { toast(rule.isActive ? "Aturan dinonaktifkan." : "Aturan diaktifkan."); load(); }
  }

  async function remove(rule: Rule) {
    if (!confirm(`Hapus aturan "${rule.name}"?`)) return;
    const res = await fetch(`/api/rules/${rule.id}`, { method: "DELETE" });
    if (res.ok) { toast("Aturan dihapus."); load(); }
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, priority: Number(form.priority) }),
    });
    const body = await res.json();
    if (res.ok) { toast("Aturan dibuat."); setForm({ ...form, name: "", pattern: "" }); load(); }
    else toast(body.error ?? "Gagal membuat aturan.", "error");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/settings" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke pengaturan</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Aturan Kategori</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Saran kategori otomatis berdasarkan deskripsi. Setiap saran bisa kamu koreksi dan atur ulang.
        </p>
      </div>
      {error && <ErrorState message={error} onRetry={load} />}

      <form onSubmit={create} className="nv-card space-y-4 p-5">
        <h2 className="flex items-center gap-2 font-bold text-navy"><Plus className="h-4 w-4" /> Aturan baru</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="nv-label" htmlFor="rname">Nama aturan</label><input id="rname" className="nv-input" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Contoh: Kopi kedai" /></div>
          <div><label className="nv-label" htmlFor="rpattern">Pola pencocokan</label><input id="rpattern" className="nv-input" required value={form.pattern} onChange={(e) => setForm({ ...form, pattern: e.target.value })} placeholder="Contoh: kopi" /></div>
          <div><label className="nv-label" htmlFor="rtype">Cara cocok</label><select id="rtype" className="nv-input" value={form.matchType} onChange={(e) => setForm({ ...form, matchType: e.target.value })}><option value="contains">Mengandung</option><option value="exact">Persis sama</option><option value="prefix">Dimulai dengan</option></select></div>
          <div><label className="nv-label" htmlFor="rcat">Kategori</label><select id="rcat" className="nv-input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        </div>
        <div>
          <label className="nv-label" htmlFor="rprio">Prioritas (lebih kecil lebih dulu)</label>
          <input id="rprio" className="nv-input" inputMode="numeric" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} />
        </div>
        <Button type="submit"><WandSparkles className="h-4 w-4" /> Buat aturan</Button>
      </form>

      {!rules ? <LoadingState /> : rules.length === 0 ? (
        <EmptyState title="Belum ada aturan" description="Buat aturan agar transaksi baru otomatis mendapat kategori yang tepat." icon={<WandSparkles className="h-6 w-6" />} />
      ) : (
        <ul className="nv-card divide-y divide-slate-100 overflow-hidden">
          {rules.map((rule) => (
            <li key={rule.id} className={clsx("flex flex-wrap items-center gap-3 p-4", !rule.isActive && "opacity-50")}>
              <span className={clsx("flex h-9 w-9 items-center justify-center rounded-xl", rule.source === "user_correction" ? "bg-navy/5 text-navy" : "bg-emerald-light text-emerald")}>
                <WandSparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{rule.name}</p>
                <p className="text-[11px] text-ink-secondary">{rule.matchType} "{rule.pattern}" → {rule.categoryName} · prioritas {rule.priority} · {rule.source === "user_correction" ? "koreksi pengguna" : "manual"}</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => toggle(rule)}>
                {rule.isActive ? <CircleSlash className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                {rule.isActive ? "Nonaktifkan" : "Aktifkan"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => remove(rule)} aria-label={`Hapus ${rule.name}`}><Trash2 className="h-4 w-4 text-danger" /></Button>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs leading-relaxed text-ink-secondary">
        Aturan dapat dinonaktifkan kapan saja (pembatalan penerapan). Koreksi kategori pada transaksi juga dapat membuat aturan baru secara otomatis.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------- imports */

export function ImportsPage() {
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [accounts, setAccounts] = useState<Category[]>([]);
  const [accountId, setAccountId] = useState("");
  const [consent, setConsent] = useState(false);
  const [filename, setFilename] = useState("");
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<Array<Record<string, unknown>> | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<Array<{ rowNumber: number; reason: string }>>([]);
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    Promise.all([
      fetch("/api/accounts").then((r) => r.json()),
      fetch("/api/imports").then((r) => r.json()),
    ]).then(([a, b]) => {
      setAccounts(a.accounts ?? []);
      setAccountId((v) => v || (a.accounts?.[0]?.id ?? ""));
      setBatches(b.batches ?? []);
    });
  }, []);
  useEffect(() => { load(); }, [load]);

  async function onFile(file: File) {
    const text = await file.text();
    setFilename(file.name);
    setCsv(text);
    setPreview(null);
  }

  async function doPreview(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/imports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consent: true, filename, csv, defaultAccountId: accountId }),
    });
    const body = await res.json();
    if (res.ok) {
      setPreview(body.preview ?? []);
      setSkipped(body.skipped ?? []);
      setBatchId(body.batch.id);
      toast(`${body.preview.length} baris siap diimpor.`);
    } else toast(body.error ?? "Gagal mem-parsing CSV.", "error");
    setBusy(false);
  }

  async function commit() {
    if (!batchId || !preview) return;
    setBusy(true);
    const res = await fetch(`/api/imports/${batchId}/commit`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ rows: preview }),
    });
    const body = await res.json();
    if (res.ok) { toast(`Berhasil mengimpor ${body.imported} transaksi.`); setPreview(null); setCsv(""); load(); }
    else toast(body.error ?? "Gagal mengimpor.", "error");
    setBusy(false);
  }

  async function revoke(id: string) {
    if (!confirm("Cabut izin integrasi/kelompok impor ini?")) return;
    const res = await fetch(`/api/imports/${id}/revoke`, { method: "POST" });
    if (res.ok) { toast("Izin impor dicabut."); load(); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/accounts" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke akun</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Impor Transaksi</h1>
        <p className="mt-1 text-sm text-ink-secondary">Impor CSV dari bank atau dompet digital. Duplikat otomatis dilewati.</p>
      </div>

      <form onSubmit={doPreview} className="nv-card space-y-4 p-5">
        <div>
          <label className="nv-label" htmlFor="file">File CSV</label>
          <input ref={fileRef} id="file" type="file" accept=".csv,text/csv" className="nv-input" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
          {filename && <p className="mt-1.5 text-xs text-ink-secondary">{filename} · {csv.length} karakter</p>}
        </div>
        <div>
          <label className="nv-label" htmlFor="acc">Akun tujuan default</label>
          <select id="acc" className="nv-input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm text-ink">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>Saya secara eksplisit menyetujui pembacaan dan pengimporan data dari file ini ke NUVORA. <span className="text-ink-secondary">Header yang didukung: tanggal, deskripsi, nominal, jenis, akun, kategori, metode, catatan.</span></span>
        </label>
        <Button type="submit" disabled={!consent || !csv || busy} loading={busy}>
          <FileSpreadsheet className="h-4 w-4" /> Pratinjau impor
        </Button>
      </form>

      {preview && (
        <section className="nv-card p-5">
          <h2 className="font-bold text-navy">Pratinjau ({preview.length} baris)</h2>
          {preview.length === 0 ? (
            <p className="mt-3 text-sm text-ink-secondary">Tidak ada baris valid. Periksa format CSV-mu.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 text-ink-secondary"><tr><th className="py-2">Tanggal</th><th>Deskripsi</th><th className="text-right">Nominal</th><th>Jenis</th></tr></thead>
                <tbody className="divide-y divide-slate-50">
                  {preview.slice(0, 20).map((row, i) => (
                    <tr key={i}><td className="py-2">{String(row.date)}</td><td>{String(row.description)}</td><td className="text-right font-semibold">{formatIDR(Number(row.amount))}</td><td>{String(row.type)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {skipped.length > 0 && <p className="mt-3 text-xs text-warning">{skipped.length} baris dilewati (duplikat atau tidak valid).</p>}
          <Button className="mt-5" onClick={commit} loading={busy} disabled={preview.length === 0}>Simpan {preview.length} transaksi</Button>
        </section>
      )}

      <section className="nv-card p-5">
        <h2 className="font-bold text-navy">Riwayat impor</h2>
        {!batches ? <LoadingState /> : batches.length === 0 ? (
          <p className="mt-2 text-sm text-ink-secondary">Belum ada impor.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {batches.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                <FileSpreadsheet className="h-4 w-4 text-ink-secondary" />
                <span className="min-w-0 flex-1 truncate font-semibold text-ink">{b.filename}</span>
                <span className={clsx("nv-chip", b.status === "completed" ? "bg-emerald-light text-emerald-dark" : "bg-slate-100 text-ink-secondary")}>{b.status}</span>
                <span className="text-xs text-ink-secondary">{b.importedRows}/{b.totalRows} berhasil</span>
                {b.status !== "revoked" && <Button size="sm" variant="ghost" onClick={() => revoke(b.id)}><ShieldCheck className="h-3.5 w-3.5" /> Cabut</Button>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/* ---------------------------------------------------------------- recurring */

export function RecurringPage() {
  const toast = useToast();
  const [items, setItems] = useState<Recurring[] | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [accounts, setAccounts] = useState<Category[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [busy, setBusy] = useState(false);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const [form, setForm] = useState({
    description: "", amount: "", type: "expense", accountId: "", categoryId: "",
    frequency: "monthly", startDate: today, endDate: "",
  });

  const load = useCallback(() => {
    Promise.all([
      fetch("/api/recurring").then((r) => r.json()),
      fetch("/api/accounts").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
    ]).then(([a, b, c]) => {
      setItems(a.recurring ?? []);
      setLogs(a.logs ?? []);
      setAccounts(b.accounts ?? []);
      setCategories(c.categories ?? []);
      setForm((f) => ({ ...f, accountId: f.accountId || (b.accounts?.[0]?.id ?? "") }));
    });
  }, []);
  useEffect(() => { load(); }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/recurring", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, endDate: form.endDate || null, categoryId: form.categoryId || null }),
    });
    const body = await res.json();
    if (res.ok) { toast("Jadwal berulang dibuat."); setForm({ ...form, description: "", amount: "" }); load(); }
    else toast(body.error ?? "Gagal membuat jadwal.", "error");
    setBusy(false);
  }

  async function action(id: string, act: "pause" | "resume" | "cancel") {
    const res = await fetch(`/api/recurring/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: act }),
    });
    if (res.ok) { toast("Jadwal diperbarui."); load(); }
  }

  async function execute() {
    setBusy(true);
    const res = await fetch("/api/recurring/execute", { method: "POST" });
    const body = await res.json();
    if (res.ok) toast(`${body.processed} transaksi dieksekusi, ${body.skipped} dilewati.`);
    else toast(body.error ?? "Gagal mengeksekusi.", "error");
    setBusy(false);
    load();
  }

  const freqLabel: Record<string, string> = { daily: "Harian", weekly: "Mingguan", monthly: "Bulanan", yearly: "Tahunan" };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/accounts" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke akun</Link>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Transaksi Berulang</h1>
          <p className="mt-1 text-sm text-ink-secondary">Gaji, sewa, tagihan, dan langganan — dijadwalkan tanpa duplikat.</p>
        </div>
        <Button variant="secondary" onClick={execute} loading={busy}><RotateCcw className="h-4 w-4" /> Jalankan sekarang</Button>
      </div>

      <form onSubmit={create} className="nv-card space-y-4 p-5">
        <h2 className="flex items-center gap-2 font-bold text-navy"><Plus className="h-4 w-4" /> Jadwal baru</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="nv-label" htmlFor="cdesc">Deskripsi</label><input id="cdesc" className="nv-input" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Contoh: Sewa kontrakan" /></div>
          <div><label className="nv-label" htmlFor="camount">Nominal (Rp)</label><input id="camount" className="nv-input" inputMode="numeric" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" /></div>
          <div><label className="nv-label" htmlFor="ctype">Jenis</label><select id="ctype" className="nv-input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}><option value="expense">Pengeluaran</option><option value="income">Pemasukan</option></select></div>
          <div><label className="nv-label" htmlFor="cfreq">Frekuensi</label><select id="cfreq" className="nv-input" value={form.frequency} onChange={(e) => setForm({ ...form, frequency: e.target.value })}>{Object.entries(freqLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="nv-label" htmlFor="cacc">Akun</label><select id="cacc" className="nv-input" value={form.accountId} onChange={(e) => setForm({ ...form, accountId: e.target.value })}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></div>
          <div><label className="nv-label" htmlFor="ccat">Kategori</label><select id="ccat" className="nv-input" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}><option value="">Tanpa kategori</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
          <div><label className="nv-label" htmlFor="cstart">Mulai</label><input id="cstart" type="date" className="nv-input" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
          <div><label className="nv-label" htmlFor="cend">Berakhir (opsional)</label><input id="cend" type="date" className="nv-input" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
        </div>
        <Button type="submit" loading={busy}><CalendarClock className="h-4 w-4" /> Buat jadwal</Button>
      </form>

      {!items ? <LoadingState /> : items.length === 0 ? (
        <EmptyState title="Belum ada jadwal" description="Jadwalkan gaji, sewa, atau langganan agar tidak perlu mencatatnya setiap bulan." icon={<CalendarClock className="h-6 w-6" />} />
      ) : (
        <ul className="nv-card divide-y divide-slate-100 overflow-hidden">
          {items.map((item) => (
            <li key={item.id} className={clsx("flex flex-wrap items-center gap-3 p-4", item.isCancelled && "opacity-50")}>
              <span className={clsx("flex h-10 w-10 items-center justify-center rounded-xl", item.type === "income" ? "bg-emerald-light text-emerald" : "bg-slate-100 text-navy")}>
                <CalendarClock className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">{item.description}</p>
                <p className="text-[11px] text-ink-secondary">{freqLabel[item.frequency]} · berikutnya {item.nextRunDate} · {item.categoryName}{item.isPaused ? " · dijeda" : ""}{item.isCancelled ? " · dibatalkan" : ""}</p>
              </div>
              <span className="shrink-0 text-sm font-bold text-navy">{formatIDR(item.amount)}</span>
              {!item.isCancelled && (
                <>
                  <Button size="sm" variant="secondary" onClick={() => action(item.id, item.isPaused ? "resume" : "pause")}>
                    {item.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                    {item.isPaused ? "Lanjut" : "Jeda"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => action(item.id, "cancel")}><Trash2 className="h-4 w-4 text-danger" /></Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <section className="nv-card p-5">
        <h2 className="font-bold text-navy">Riwayat eksekusi</h2>
        {logs.length === 0 ? <p className="mt-2 text-sm text-ink-secondary">Belum ada eksekusi.</p> : (
          <ul className="mt-3 divide-y divide-slate-100">
            {logs.slice(0, 20).map((log) => (
              <li key={log.id} className="flex items-center justify-between py-2 text-xs">
                <span className="text-ink">{log.scheduledFor} · {log.recurringId}</span>
                <span className={clsx("nv-chip", log.status === "executed" ? "bg-emerald-light text-emerald-dark" : "bg-slate-100 text-ink-secondary")}>{log.status}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
