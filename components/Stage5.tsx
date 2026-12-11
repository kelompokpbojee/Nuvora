"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import {
  BellPlus,
  BrainCircuit,
  CircleCheck,
  Loader2,
  PiggyBank,
  Plus,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { formatIDR } from "@/lib/money";
import { useToast } from "@/components/Toast";

interface Goal {
  id: string; name: string; targetAmount: number; targetDate: string | null;
  progress: {
    saved: number; verified: number; trackedOnly: number; remaining: number;
    percent: number | null; daysLeft: number | null; requiredPerDay: number | null;
    onTrack: boolean | null; completed: boolean;
  };
}
interface Contribution { id: string; amount: number; kind: string; note: string | null; createdAt: string }
interface Prefs {
  budgetAlerts: boolean; billReminders: boolean; weeklySummary: boolean;
  unusualExpense: boolean; savingReminder: boolean; syncStatus: boolean;
  frequency: string; quietStart: string | null; quietEnd: string | null;
}

/* ------------------------------------------------------------------ goals */

export function GoalsPage() {
  const toast = useToast();
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [selected, setSelected] = useState<Goal | null>(null);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", targetAmount: "", targetDate: "" });
  const [contrib, setContrib] = useState({ amount: "", note: "", kind: "tracked" });

  const load = useCallback(() => {
    fetch("/api/goals")
      .then((r) => r.json())
      .then((b) => setGoals(b.goals ?? []))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function openGoal(id: string) {
    const res = await fetch(`/api/goals/${id}`);
    const body = await res.json();
    setSelected(body.goal);
    setContributions(body.contributions ?? []);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, targetDate: form.targetDate || null }),
    });
    if (res.ok) { toast("Target tabungan dibuat."); setForm({ name: "", targetAmount: "", targetDate: "" }); load(); }
    else toast("Gagal membuat target.", "error");
  }

  async function addContribution(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    const res = await fetch(`/api/goals/${selected.id}/contributions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...contrib, note: contrib.note || null }),
    });
    if (res.ok) { toast("Kontribusi dicatat."); setContrib({ amount: "", note: "", kind: "tracked" }); await openGoal(selected.id); load(); }
    else toast("Gagal mencatat kontribusi.", "error");
  }

  async function archive(id: string) {
    if (!confirm("Arsipkan target ini?")) return;
    const res = await fetch(`/api/goals/${id}`, { method: "DELETE" });
    if (res.ok) { toast("Target diarsipkan."); setSelected(null); load(); }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/insights" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke wawasan</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Target Tabungan</h1>
        <p className="mt-1 text-sm text-ink-secondary">Pantau progres tabungan. Tabungan yang hanya dicatat dibedakan dari setoran terverifikasi.</p>
      </div>
      {error && <ErrorState message={error} onRetry={load} />}

      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        <form onSubmit={create} className="nv-card h-fit space-y-4 p-5">
          <h2 className="flex items-center gap-2 font-bold text-navy"><Plus className="h-4 w-4" /> Target baru</h2>
          <div><label className="nv-label" htmlFor="gname">Nama target</label><input id="gname" className="nv-input" required minLength={2} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Contoh: Dana darurat" /></div>
          <div><label className="nv-label" htmlFor="gamount">Nominal target (Rp)</label><input id="gamount" className="nv-input" inputMode="numeric" required value={form.targetAmount} onChange={(e) => setForm({ ...form, targetAmount: e.target.value })} placeholder="0" /></div>
          <div><label className="nv-label" htmlFor="gdate">Tanggal target (opsional)</label><input id="gdate" type="date" className="nv-input" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} /></div>
          <Button type="submit"><Target className="h-4 w-4" /> Buat target</Button>
        </form>

        <div className="space-y-4">
          {!goals ? <LoadingState /> : goals.length === 0 ? (
            <EmptyState title="Belum ada target" description="Buat target tabungan pertama untuk memantau progresmu." icon={<PiggyBank className="h-6 w-6" />} />
          ) : goals.map((g) => {
            const pct = Math.min(g.progress.percent ?? 0, 100);
            return (
              <button key={g.id} type="button" onClick={() => openGoal(g.id)} className={clsx("nv-card w-full p-5 text-left transition hover:border-emerald", selected?.id === g.id && "border-emerald")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-navy">{g.name}</p>
                    <p className="text-xs text-ink-secondary">Target {formatIDR(g.targetAmount)}{g.targetDate ? ` · ${g.targetDate}` : ""}</p>
                  </div>
                  <span className={clsx("nv-chip", g.progress.completed ? "bg-emerald-light text-emerald-dark" : "bg-slate-100 text-ink-secondary")}>{g.progress.percent ?? 0}%</span>
                </div>
                <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-emerald" style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-3 flex justify-between text-xs text-ink-secondary">
                  <span>Terkumpul {formatIDR(g.progress.saved)}</span>
                  <span>Sisa {formatIDR(g.progress.remaining)}</span>
                </div>
                {g.progress.onTrack === false && <p className="mt-2 text-[11px] text-warning">Di bawah target waktu. Perkiraan {formatIDR(g.progress.requiredPerDay ?? 0)}/hari.</p>}
              </button>
            );
          })}
        </div>
      </div>

      {selected && (
        <section className="nv-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-navy">Detail: {selected.name}</h2>
            <Button size="sm" variant="secondary" onClick={() => archive(selected.id)}>Arsipkan</Button>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3 text-sm">
            <div><p className="text-xs text-ink-secondary">Tercatat</p><p className="font-bold text-ink">{formatIDR(selected.progress.saved)}</p></div>
            <div><p className="text-xs text-ink-secondary">Terverifikasi</p><p className="font-bold text-emerald">{formatIDR(selected.progress.verified)}</p></div>
            <div><p className="text-xs text-ink-secondary">Hanya dilacak</p><p className="font-bold text-warning">{formatIDR(selected.progress.trackedOnly)}</p></div>
          </div>
          <form onSubmit={addContribution} className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <input className="nv-input" inputMode="numeric" required placeholder="Nominal (Rp)" value={contrib.amount} onChange={(e) => setContrib({ ...contrib, amount: e.target.value })} aria-label="Nominal kontribusi" />
            <input className="nv-input" placeholder="Catatan" value={contrib.note} onChange={(e) => setContrib({ ...contrib, note: e.target.value })} aria-label="Catatan kontribusi" />
            <select className="nv-input" value={contrib.kind} onChange={(e) => setContrib({ ...contrib, kind: e.target.value })} aria-label="Jenis kontribusi">
              <option value="tracked">Hanya dilacak</option>
              <option value="verified_transfer">Transfer terverifikasi</option>
            </select>
            <div className="sm:col-span-3"><Button type="submit"><Plus className="h-4 w-4" /> Tambah kontribusi</Button></div>
          </form>
          <ul className="mt-5 divide-y divide-slate-100">
            {contributions.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2 text-sm">
                <span className="text-ink">{c.note || (c.kind === "verified_transfer" ? "Transfer terverifikasi" : "Catatan manual")}</span>
                <span className="font-semibold text-navy">{formatIDR(c.amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* --------------------------------------------------------- notifications */

export function NotificationSettings() {
  const toast = useToast();
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/notifications/preferences").then((r) => r.json()).then((b) => setPrefs(b.preferences));
  }, []);

  async function save(next: Prefs) {
    setPrefs(next);
    await fetch("/api/notifications/preferences", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next),
    });
    toast("Preferensi notifikasi disimpan.");
  }

  async function generate() {
    setBusy(true);
    const res = await fetch("/api/notifications/generate", { method: "POST" });
    const body = await res.json();
    if (res.ok) {
      toast(`${body.created} notifikasi dibuat${body.skipped ? `, ${body.skipped} duplikat dilewati` : ""}.`);
      window.dispatchEvent(new Event("nuvora:notifications"));
    } else toast("Gagal membuat notifikasi.", "error");
    setBusy(false);
  }

  if (!prefs) return <LoadingState />;
  const toggles: Array<[keyof Prefs, string]> = [
    ["budgetAlerts", "Peringatan anggaran"],
    ["billReminders", "Tagihan & jadwal berulang"],
    ["weeklySummary", "Ringkasan mingguan"],
    ["unusualExpense", "Pengeluaran tidak biasa"],
    ["savingReminder", "Pengingat menabung"],
    ["syncStatus", "Status sinkronisasi"],
  ];
  return (
    <section className="nv-card p-5">
      <h2 className="flex items-center gap-2 font-bold text-navy"><Settings2 className="h-5 w-5 text-emerald" /> Preferensi notifikasi</h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {toggles.map(([key, label]) => (
          <label key={key} className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-ink">
            <input type="checkbox" className="h-4 w-4 accent-emerald" checked={!!prefs[key]}
              onChange={(e) => save({ ...prefs, [key]: e.target.checked })} />
            {label}
          </label>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div><label className="nv-label" htmlFor="freq">Frekuensi</label><select id="freq" className="nv-input" value={prefs.frequency} onChange={(e) => save({ ...prefs, frequency: e.target.value })}><option value="realtime">Realtime</option><option value="harian">Harian</option><option value="mingguan">Mingguan</option></select></div>
        <div><label className="nv-label" htmlFor="qs">Jam tenang mulai</label><input id="qs" className="nv-input" type="time" value={prefs.quietStart ?? ""} onChange={(e) => save({ ...prefs, quietStart: e.target.value || null })} /></div>
        <div><label className="nv-label" htmlFor="qe">Jam tenang selesai</label><input id="qe" className="nv-input" type="time" value={prefs.quietEnd ?? ""} onChange={(e) => save({ ...prefs, quietEnd: e.target.value || null })} /></div>
      </div>
      <Button className="mt-5" onClick={generate} loading={busy}><BellPlus className="h-4 w-4" /> Hasilkan notifikasi sekarang</Button>
      <p className="mt-3 text-[11px] leading-relaxed text-ink-secondary">Notifikasi dibuat dari data aktual dengan kunci unik agar tidak duplikat. Selama jam tenang, tidak ada notifikasi baru yang dibuat.</p>
    </section>
  );
}

/* --------------------------------------------------------------------- AI */

export function AiPage() {
  const toast = useToast();
  const [status, setStatus] = useState<{
    configured: boolean; status: string; monthlyRequestLimit: number;
    usage: { requests: number; costEstimate: number };
  } | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<{ answer: string; basis: string; source: string; status?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/ai/status").then((r) => r.json()).then(setStatus);
  }, []);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/ai/query", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    const body = await res.json();
    if (res.ok) setAnswer(body);
    else toast(body.error ?? "Gagal memproses pertanyaan.", "error");
    setBusy(false);
  }

  const suggestions = [
    "Berapa pengeluaran saya bulan ini?",
    "Kategori apa yang paling banyak menghabiskan uang?",
    "Apakah anggaran saya masih aman?",
    "Bagaimana cara menghemat uang?",
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/insights" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke wawasan</Link>
        <h1 className="mt-3 flex items-center gap-2 text-2xl font-extrabold tracking-tight text-navy"><BrainCircuit className="h-6 w-6 text-emerald" /> NUVORA AI</h1>
        <p className="mt-1 text-sm text-ink-secondary">Asisten opsional. Selalu menjelaskan perhitungan dan tidak mengarang catatan keuangan.</p>
      </div>

      <section className="nv-card flex flex-wrap items-center gap-3 p-5">
        <span className={clsx("nv-chip", status?.configured ? "bg-emerald-light text-emerald-dark" : "bg-slate-100 text-ink-secondary")}>
          {status?.configured ? <CircleCheck className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
          {status?.status ?? "Memeriksa status..."}
        </span>
        <span className="text-xs text-ink-secondary">
          {status ? `${status.usage.requests}/${status.monthlyRequestLimit} permintaan bulan ini · estimasi biaya ${formatIDR(status.usage.costEstimate / 100)}` : ""}
        </span>
      </section>

      <form onSubmit={ask} className="nv-card space-y-4 p-5">
        <label className="nv-label" htmlFor="q">Tanya tentang keuanganmu</label>
        <textarea id="q" className="nv-input min-h-24" required value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Contoh: Berapa pengeluaran saya bulan ini?" />
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => <button type="button" key={s} onClick={() => setQuestion(s)} className="rounded-full bg-slate-100 px-3 py-1.5 text-xs text-ink-secondary hover:bg-slate-200">{s}</button>)}
        </div>
        <Button type="submit" loading={busy}><Send className="h-4 w-4" /> Tanya</Button>
      </form>

      {answer && (
        <section className="nv-card p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-emerald" />
            <p className="text-sm font-bold text-navy">Jawaban</p>
            <span className="nv-chip ml-auto bg-slate-100 text-ink-secondary">{answer.source === "ai" ? "AI" : "Wawasan dasar"}</span>
          </div>
          {answer.status && <p className="mt-3 text-xs text-warning">{answer.status}</p>}
          <p className="mt-3 text-sm leading-relaxed text-ink">{answer.answer}</p>
          <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] leading-relaxed text-ink-secondary"><strong>Dasar perhitungan:</strong> {answer.basis}</p>
        </section>
      )}

      <p className="text-[11px] leading-relaxed text-ink-secondary">
        Kunci API disimpan hanya di server. AI tidak mengeksekusi transaksi, tidak menjanjikan imbal hasil investasi, dan tidak mengakses data tanpa otorisasi. Jika AI tidak tersedia, wawasan deterministik tetap ditampilkan.
      </p>
    </div>
  );
}
