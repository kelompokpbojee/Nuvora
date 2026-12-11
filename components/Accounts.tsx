"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArrowRight, ArrowRightLeft, History, Plus, Wallet } from "lucide-react";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { AccountTypeIcon, accountTypeLabels } from "@/components/AccountTypeIcon";
import { formatIDR } from "@/lib/money";
import type { Account } from "@/types/domain";
import { useToast } from "@/components/Toast";

export function AccountsPage() {
  const toast = useToast();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [archived, setArchived] = useState<Account[]>([]);
  const [transfers, setTransfers] = useState<Array<{ id: string; fromAccountId: string; toAccountId: string; amount: number; occurredAt: string; description: string | null }>>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    Promise.all([
      fetch("/api/accounts").then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "Gagal memuat akun.");
        return body;
      }),
      fetch("/api/transfers").then((r) => r.json()),
    ])
      .then(([body, t]) => {
        setAccounts(body.accounts as Account[]);
        setArchived((body.archived as Account[]) ?? []);
        setTransfers((t.transfers as typeof transfers) ?? []);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => { load(); }, [load]);

  async function archive(account: Account) {
    if (!confirm(`Arsipkan akun "${account.name}"? Riwayat transaksi tetap tersimpan.`)) return;
    const res = await fetch(`/api/accounts/${account.id}`, { method: "DELETE" });
    if (res.ok) {
      toast("Akun diarsipkan.");
      load();
    } else {
      toast("Gagal mengarsipkan akun.", "error");
    }
  }

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!accounts) return <LoadingState label="Memuat akun..." />;

  const total = accounts.reduce((sum, a) => sum + a.openingBalance, 0);
  const accountName = (id: string) => {
    const found = [...accounts, ...archived].find((a) => a.id === id);
    return found?.name ?? id.slice(0, 8);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald">Pengelolaan</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Akun & Dompet</h1>
          <p className="mt-1.5 text-sm text-ink-secondary">Kelola semua sumber dana kamu dalam satu tempat.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/recurring" className="nv-btn-secondary text-sm">Berulang</Link>
          <Link href="/imports" className="nv-btn-secondary text-sm">Impor CSV</Link>
          <Link href="/reconciliations" className="nv-btn-secondary text-sm">Rekonsiliasi</Link>
          <Link href="/accounts/new" className="nv-btn-primary text-sm">
            <Plus className="h-4 w-4" /> Tambah akun
          </Link>
        </div>
      </div>

      <div className="nv-card p-5">
        <p className="text-xs font-semibold text-ink-secondary">Total saldo awal tercatat</p>
        <p className="mt-1 text-2xl font-extrabold text-navy">{formatIDR(total)}</p>
        <p className="mt-1 text-[11px] text-ink-secondary">
          Saldo akhir dihitung dari transaksi. Lihat dasbor untuk saldo terkini.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(Object.keys(accountTypeLabels) as Array<keyof typeof accountTypeLabels>).map((type) => {
          const list = accounts.filter((a) => a.type === type);
          return (
            <div key={type} className="nv-card p-4">
              <p className="truncate text-xs font-semibold text-ink-secondary">{accountTypeLabels[type]}</p>
              <p className="mt-1 text-lg font-extrabold text-navy">{list.length} akun</p>
              <p className="mt-0.5 text-[11px] text-ink-secondary">{formatIDR(list.reduce((s, a) => s + a.openingBalance, 0))}</p>
            </div>
          );
        })}
      </div>

      {accounts.length === 0 ? (
        <EmptyState
          title="Belum ada akun"
          description="Tambahkan dompet, rekening bank, atau uang tunai agar kamu bisa mulai mencatat transaksi."
          icon={<Wallet className="h-6 w-6" />}
          action={<Link href="/accounts/new" className="nv-btn-primary text-sm"><Plus className="h-4 w-4" /> Tambah akun pertama</Link>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((a) => (
            <div key={a.id} className="nv-card p-5">
              <div className="flex items-start justify-between gap-3">
                <AccountTypeIcon type={a.type} />
                <button
                  type="button"
                  onClick={() => archive(a)}
                  className="rounded-lg p-2 text-ink-secondary transition hover:bg-slate-100 hover:text-danger"
                  aria-label={`Arsipkan ${a.name}`}
                >
                  <Archive className="h-4 w-4" />
                </button>
              </div>
              <h2 className="mt-4 font-bold text-navy">{a.name}</h2>
              <p className="text-xs text-ink-secondary">{accountTypeLabels[a.type]}{a.institution ? ` · ${a.institution}` : ""}</p>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-xs text-ink-secondary">Saldo awal</span>
                <span className="text-sm font-bold text-ink">{formatIDR(a.openingBalance)}</span>
              </div>
              <span className="mt-3 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-ink-secondary">
                {a.balanceSource === "provider_verified" ? "Terverifikasi" : a.balanceSource === "imported" ? "Diimpor" : "Tercatat"}
              </span>
              <Link
                href={`/transactions?accountId=${a.id}`}
                className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-ink transition hover:border-emerald hover:text-emerald"
              >
                <History className="h-3.5 w-3.5" /> Lihat riwayat <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}

      <section className="nv-card p-5">
        <h2 className="flex items-center gap-2 font-bold text-navy"><ArrowRightLeft className="h-5 w-5 text-emerald" /> Transfer internal terakhir</h2>
        {transfers.length === 0 ? (
          <p className="mt-3 text-sm text-ink-secondary">Belum ada transfer antar akun.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {transfers.slice(0, 5).map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="min-w-0 flex-1 truncate text-ink">
                  {t.description || "Transfer antar akun"}
                  <span className="block text-[11px] text-ink-secondary">
                    {accountName(t.fromAccountId)} → {accountName(t.toAccountId)}
                  </span>
                </span>
                <span className="shrink-0 font-semibold text-navy">{formatIDR(t.amount)}</span>
                <span className="shrink-0 text-[11px] text-ink-secondary">{new Date(t.occurredAt).toLocaleDateString("id-ID", { day: "2-digit", month: "short", timeZone: "Asia/Jakarta" })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="nv-card p-5">
        <h2 className="flex items-center gap-2 font-bold text-navy"><Archive className="h-5 w-5 text-ink-secondary" /> Akun arsip</h2>
        {archived.length === 0 ? (
          <p className="mt-3 text-sm text-ink-secondary">Tidak ada akun yang diarsipkan.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {archived.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <span className="min-w-0 flex-1 truncate text-ink">{a.name}</span>
                <span className="text-xs text-ink-secondary">{accountTypeLabels[a.type]}</span>
                <span className="font-semibold text-navy">{formatIDR(a.openingBalance)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[11px] text-ink-secondary">Riwayat transaksi akun arsip tetap tersimpan dan tetap dihitung dalam laporan.</p>
      </section>
    </div>
  );
}

export function AccountForm({ mode, accountId }: { mode: "new" | "edit"; accountId?: string }) {
  const toast = useToast();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    type: "cash" as Account["type"],
    openingBalance: "0",
    institution: "",
    note: "",
  });

  useEffect(() => {
    if (mode !== "edit" || !accountId) return;
    fetch(`/api/accounts/${accountId}`)
      .then((r) => r.json())
      .then((body) => {
        const a = body.account as Account | undefined;
        if (!a) return;
        setForm({
          name: a.name,
          type: a.type,
          openingBalance: String(a.openingBalance),
          institution: a.institution ?? "",
          note: a.note ?? "",
        });
      });
  }, [mode, accountId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(mode === "new" ? "/api/accounts" : `/api/accounts/${accountId}`, {
        method: mode === "new" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json", ...(mode === "new" ? { "Idempotency-Key": crypto.randomUUID() } : {}) },
        body: JSON.stringify(form),
      });
      const body = await res.json();
      if (!res.ok) { setError(body.error ?? "Gagal menyimpan akun."); return; }
      toast(mode === "new" ? "Akun berhasil dibuat." : "Akun diperbarui.");
      router.push("/accounts");
      router.refresh();
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link href="/accounts" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke akun</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">{mode === "new" ? "Tambah akun baru" : "Edit akun"}</h1>
        <p className="mt-1 text-sm text-ink-secondary">Saldo awal adalah saldo saat kamu mulai mencatat di NUVORA.</p>
      </div>
      {error && <ErrorState message={error} compact />}
      <form onSubmit={submit} className="nv-card space-y-5 p-6">
        <div>
          <label className="nv-label" htmlFor="name">Nama akun</label>
          <input id="name" className="nv-input" required minLength={2} placeholder="Contoh: BCA Utama" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
        </div>
        <div>
          <label className="nv-label" htmlFor="type">Jenis akun</label>
          <select id="type" className="nv-input" value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as Account["type"] }))}>
            {Object.entries(accountTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div>
          <label className="nv-label" htmlFor="opening">Saldo awal (Rp)</label>
          <input id="opening" className="nv-input" inputMode="numeric" placeholder="0" value={form.openingBalance} onChange={(e) => setForm((f) => ({ ...f, openingBalance: e.target.value }))} />
          <p className="mt-1.5 text-xs text-ink-secondary">Boleh kosong atau 0. Format: 1500000 atau 1.500.000.</p>
        </div>
        <div>
          <label className="nv-label" htmlFor="institution">Institusi (opsional)</label>
          <input id="institution" className="nv-input" placeholder="Contoh: BCA, GoPay" value={form.institution} onChange={(e) => setForm((f) => ({ ...f, institution: e.target.value }))} />
        </div>
        <div>
          <label className="nv-label" htmlFor="note">Catatan (opsional)</label>
          <textarea id="note" className="nv-input min-h-20" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
        </div>
        <Button type="submit" fullWidth loading={loading}>
          {mode === "new" ? "Buat akun" : "Simpan perubahan"}
        </Button>
      </form>
    </div>
  );
}
