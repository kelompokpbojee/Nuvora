"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Circle,
  Clock3,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  XCircle,
} from "lucide-react";
import clsx from "clsx";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { formatIDR } from "@/lib/money";
import { useToast } from "@/components/Toast";
import { enqueue } from "@/lib/offline/queue";
import type { Account, Category, Transaction, TxStatus } from "@/types/domain";

interface TxDetail extends Transaction {
  statusHistory: Array<{ fromStatus: string | null; toStatus: string; reason: string | null; createdAt: string }>;
}

const statusLabels: Record<TxStatus, string> = {
  draft: "Draf",
  pending: "Menunggu",
  completed: "Selesai",
  failed: "Gagal",
  cancelled: "Dibatalkan",
};

const statusStyles: Record<TxStatus, string> = {
  draft: "bg-slate-100 text-ink-secondary",
  pending: "bg-warning/10 text-warning",
  completed: "bg-emerald-light text-emerald-dark",
  failed: "bg-danger/10 text-danger",
  cancelled: "bg-slate-100 text-ink-secondary line-through",
};

export function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[] | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"all" | "income" | "expense">("all");
  const [status, setStatus] = useState<"all" | TxStatus>("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [accountId, setAccountId] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest" | "amount_desc" | "amount_asc">("newest");
  const [limit, setLimit] = useState(50);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    fetch("/api/accounts")
      .then((r) => r.json())
      .then((body) => setAccounts(body.accounts ?? []))
      .catch(() => undefined);
  }, []);

  const load = useCallback(() => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (search) params.set("search", search);
    if (type !== "all") params.set("type", type);
    if (status !== "all") params.set("status", status);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (accountId) params.set("accountId", accountId);
    if (sort !== "newest") params.set("sort", sort);

    fetch(`/api/transactions?${params.toString()}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "Gagal memuat transaksi.");
        return body.transactions as Transaction[];
      })
      .then((list) => {
        setTransactions(list);
        setHasMore(list.length >= limit);
      })
      .catch((e: Error) => setError(e.message));
  }, [search, type, status, from, to, accountId, sort, limit]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setLimit(50); }, [search, type, status, from, to, accountId, sort]);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("accountId");
    if (id) setAccountId(id);
  }, []);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!transactions) return <LoadingState label="Memuat riwayat transaksi..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-emerald">Catatan keuangan</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-navy sm:text-3xl">Transaksi</h1>
          <p className="mt-1.5 text-sm text-ink-secondary">Semua pemasukan dan pengeluaranmu, dalam satu tempat.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/transfers/new" className="nv-btn-secondary text-sm"><Send className="h-4 w-4" /> Transfer</Link>
          <Link href="/transactions/new/expense" className="nv-btn-primary text-sm"><Plus className="h-4 w-4" /> Tambah</Link>
        </div>
      </div>

      <div className="nv-card space-y-3 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
          <input className="nv-input pl-10" placeholder="Cari deskripsi transaksi..." value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Cari transaksi" />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "expense", "income"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setType(v)} className={clsx("rounded-full px-3 py-1.5 text-xs font-semibold transition", type === v ? "bg-navy text-white" : "bg-slate-100 text-ink-secondary hover:bg-slate-200")}>
              {v === "all" ? "Semua" : v === "expense" ? "Pengeluaran" : "Pemasukan"}
            </button>
          ))}
          <span className="mx-1 w-px bg-slate-200" />
          {(["all", "completed", "pending", "draft", "cancelled", "failed"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setStatus(v)} className={clsx("rounded-full px-3 py-1.5 text-xs font-semibold transition", status === v ? "bg-emerald-light text-emerald-dark" : "bg-slate-100 text-ink-secondary hover:bg-slate-200")}>
              {v === "all" ? "Semua status" : statusLabels[v]}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="nv-label" htmlFor="from-date">Dari tanggal</label>
            <input id="from-date" type="date" className="nv-input" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <label className="nv-label" htmlFor="to-date">Sampai tanggal</label>
            <input id="to-date" type="date" className="nv-input" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="nv-label" htmlFor="account-filter">Akun</label>
            <select id="account-filter" className="nv-input" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">Semua akun</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="nv-label" htmlFor="sort">Urutkan</label>
            <select id="sort" className="nv-input" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
              <option value="newest">Terbaru dulu</option>
              <option value="oldest">Terlama dulu</option>
              <option value="amount_desc">Nominal terbesar</option>
              <option value="amount_asc">Nominal terkecil</option>
            </select>
          </div>
        </div>
        {(search || type !== "all" || status !== "all" || from || to || accountId || sort !== "newest") && (
          <button
            type="button"
            onClick={() => { setSearch(""); setType("all"); setStatus("all"); setFrom(""); setTo(""); setAccountId(""); setSort("newest"); }}
            className="text-xs font-semibold text-emerald hover:underline"
          >
            Atur ulang filter
          </button>
        )}
      </div>

      {(transactions?.length ?? 0) === 0 ? (
        <EmptyState
          title={transactions.length === 0 ? "Belum ada transaksi" : "Tidak ada hasil"}
          description={transactions.length === 0 ? "Catat pengeluaran pertamamu untuk mulai memahami ke mana uangmu pergi." : "Coba ubah kata kunci atau filter pencarianmu."}
          action={transactions.length === 0 ? <Link href="/transactions/new/expense" className="nv-btn-primary text-sm"><Plus className="h-4 w-4" /> Tambah transaksi</Link> : undefined}
        />
      ) : (
        <ul className="nv-card divide-y divide-slate-100 overflow-hidden">
          {(transactions ?? []).map((t) => (
            <li key={t.id}>
              <Link href={`/transactions/${t.id}`} className="flex items-center gap-3 p-4 transition hover:bg-slate-50">
                <span className={clsx("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", t.type === "income" ? "bg-emerald-light text-emerald" : "bg-slate-100 text-navy")}>
                  {t.type === "income" ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">{t.description}</span>
                  <span className="mt-0.5 block text-[11px] text-ink-secondary">
                    {new Date(t.occurredAt).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta" })}
                    {t.isInternalTransfer && " · Transfer internal"}
                  </span>
                </span>
                <span className={clsx("nv-chip hidden sm:inline-flex", statusStyles[t.status])}>{statusLabels[t.status]}</span>
                <span className={clsx("shrink-0 text-sm font-extrabold", t.type === "income" ? "text-emerald" : "text-ink")}>
                  {t.type === "income" ? "+" : "−"}{formatIDR(t.amount)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {hasMore && (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={() => setLimit((v) => v + 50)}>
            Muat lebih banyak
          </Button>
        </div>
      )}
    </div>
  );
}

export function TransactionForm({ type }: { type: "income" | "expense" }) {
  const toast = useToast();
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const [form, setForm] = useState({ amount: "", description: "", categoryId: "", accountId: "", occurredAt: today, paymentMethod: "", note: "", status: "completed" });

  useEffect(() => {
    Promise.all([
      fetch("/api/accounts").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
    ]).then(([a, c]) => {
      setAccounts(a.accounts ?? []);
      setCategories(c.categories ?? []);
      setForm((f) => ({ ...f, accountId: f.accountId || (a.accounts?.[0]?.id ?? "") }));
    });
  }, []);

  const visibleCategories = categories.filter((c) => c.kind === type || c.kind === "both");
  const isIncome = type === "income";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const key = crypto.randomUUID();
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": key },
        body: JSON.stringify({
          ...form,
          type,
          categoryId: form.categoryId || null,
          paymentMethod: form.paymentMethod || null,
          note: form.note || null,
          occurredAt: new Date(`${form.occurredAt}T12:00:00+07:00`).toISOString(),
        }),
      });
      const body = await res.json();
      if (!res.ok) { setError(body.error ?? "Gagal menyimpan transaksi."); return; }
      toast(isIncome ? "Pemasukan berhasil dicatat." : "Pengeluaran berhasil dicatat.");
      router.push("/transactions");
      router.refresh();
    } catch {
      // Jaringan putus: simpan secara lokal untuk disinkronisasi nanti.
      enqueue({
        clientId: key,
        kind: "transaction.create",
        payload: {
          ...form,
          type,
          categoryId: form.categoryId || null,
          paymentMethod: form.paymentMethod || null,
          note: form.note || null,
          occurredAt: new Date(`${form.occurredAt}T12:00:00+07:00`).toISOString(),
        },
      });
      toast("Tersimpan secara lokal. Akan disinkronisasi saat jaringan kembali.", "info");
      router.push("/sync");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link href="/transactions" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke transaksi</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">{isIncome ? "Tambah pemasukan" : "Tambah pengeluaran"}</h1>
        <p className="mt-1 text-sm text-ink-secondary">Catat dalam beberapa detik. Kamu bisa mengubahnya nanti.</p>
      </div>
      {error && <ErrorState message={error} compact />}
      <form onSubmit={submit} className="nv-card space-y-5 p-6">
        <div>
          <label className="nv-label" htmlFor="amount">Nominal (Rp)</label>
          <input id="amount" className="nv-input text-xl font-bold" inputMode="numeric" autoFocus required placeholder="0" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
          <p className="mt-1.5 text-xs text-ink-secondary">Contoh: 25000, 1.500.000, atau 1,5 jt</p>
        </div>
        <div>
          <label className="nv-label" htmlFor="description">Deskripsi</label>
          <input id="description" className="nv-input" required maxLength={120} placeholder={isIncome ? "Contoh: Gaji bulanan" : "Contoh: Kopi di kedai"} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="nv-label" htmlFor="account">Akun</label>
            <select id="account" className="nv-input" required value={form.accountId} onChange={(e) => setForm((f) => ({ ...f, accountId: e.target.value }))}>
              <option value="">Pilih akun</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="nv-label" htmlFor="category">Kategori</label>
            <select id="category" className="nv-input" value={form.categoryId} onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}>
              <option value="">Tanpa kategori</option>
              {visibleCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="nv-label" htmlFor="date">Tanggal</label>
            <input id="date" type="date" className="nv-input" required value={form.occurredAt} onChange={(e) => setForm((f) => ({ ...f, occurredAt: e.target.value }))} />
          </div>
          <div>
            <label className="nv-label" htmlFor="method">Metode pembayaran</label>
            <input id="method" className="nv-input" placeholder="Contoh: QRIS, Tunai" value={form.paymentMethod} onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))} />
          </div>
        </div>
        <div>
          <label className="nv-label" htmlFor="note">Catatan (opsional)</label>
          <textarea id="note" className="nv-input min-h-20" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
        </div>
        <Button type="submit" fullWidth loading={loading}>
          {isIncome ? "Simpan pemasukan" : "Simpan pengeluaran"}
        </Button>
      </form>
    </div>
  );
}

export function TransactionDetail({ id }: { id: string }) {
  const toast = useToast();
  const [detail, setDetail] = useState<TxDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    fetch(`/api/transactions/${id}`)
      .then(async (r) => {
        const body = await r.json();
        if (!r.ok) throw new Error(body.error ?? "Transaksi tidak ditemukan.");
        return body as { transaction: Transaction; statusHistory: TxDetail["statusHistory"] };
      })
      .then((body) => setDetail({ ...body.transaction, statusHistory: body.statusHistory }))
      .catch((e: Error) => setError(e.message));
  }, [id]);
  useEffect(() => { load(); }, [load]);

  async function setStatus(status: string, reason?: string) {
    setBusy(true);
    const res = await fetch(`/api/transactions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, reason }),
    });
    const body = await res.json();
    if (res.ok) { toast("Status transaksi diperbarui."); load(); }
    else toast(body.error ?? "Gagal mengubah status.", "error");
    setBusy(false);
  }

  async function submitRefund(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/refunds", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ originalTxId: id, amount: refundAmount, reason: refundReason }),
    });
    const body = await res.json();
    if (res.ok) { toast("Pengembalian dana berhasil dicatat."); setRefundAmount(""); setRefundReason(""); load(); }
    else toast(body.error ?? "Gagal mencatat pengembalian.", "error");
    setBusy(false);
  }

  if (error) return <ErrorState message={error} />;
  if (!detail) return <LoadingState />;

  const editable = detail.status === "draft" || detail.status === "pending";
  const canRefund = detail.status === "completed" && detail.type === "expense" && !detail.isInternalTransfer;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/transactions" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke transaksi</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Detail transaksi</h1>
      </div>

      <section className="nv-card p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <span className={clsx("nv-chip", statusStyles[detail.status])}>{statusLabels[detail.status]}</span>
            <h2 className="mt-3 text-xl font-bold text-navy">{detail.description}</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {new Date(detail.occurredAt).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" })} WIB
            </p>
          </div>
          <span className={clsx("shrink-0 text-2xl font-extrabold", detail.type === "income" ? "text-emerald" : "text-ink")}>
            {detail.type === "income" ? "+" : "−"}{formatIDR(detail.amount)}
          </span>
        </div>
        <dl className="mt-6 grid gap-4 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-ink-secondary">Jenis</dt><dd className="mt-0.5 font-semibold text-ink">{detail.type === "income" ? "Pemasukan" : "Pengeluaran"}</dd></div>
          <div><dt className="text-xs text-ink-secondary">Akun</dt><dd className="mt-0.5 font-semibold text-ink">{detail.accountId}</dd></div>
          <div><dt className="text-xs text-ink-secondary">Metode pembayaran</dt><dd className="mt-0.5 font-semibold text-ink">{detail.paymentMethod ?? "—"}</dd></div>
          <div><dt className="text-xs text-ink-secondary">Transfer internal</dt><dd className="mt-0.5 font-semibold text-ink">{detail.isInternalTransfer ? "Ya" : "Tidak"}</dd></div>
          <div className="sm:col-span-2"><dt className="text-xs text-ink-secondary">Catatan</dt><dd className="mt-0.5 font-semibold text-ink">{detail.note ?? "—"}</dd></div>
        </dl>
      </section>

      <section className="nv-card p-6">
        <h2 className="font-bold text-navy">Jejak status</h2>
        <ol className="mt-4 space-y-3">
          {detail.statusHistory.map((h, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span className="mt-0.5 text-emerald">{h.toStatus === "completed" ? <Check className="h-4 w-4" /> : <Circle className="h-4 w-4" />}</span>
              <div>
                <p className="font-semibold text-ink">{h.fromStatus ? `${h.fromStatus} → ` : ""}{h.toStatus}</p>
                {h.reason && <p className="text-xs text-ink-secondary">{h.reason}</p>}
                <p className="text-[11px] text-ink-secondary">{new Date(h.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {editable && (
        <section className="nv-card p-6">
          <h2 className="font-bold text-navy">Aksi</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {detail.status === "draft" && <Button variant="secondary" loading={busy} onClick={() => setStatus("pending")}><Clock3 className="h-4 w-4" /> Ajukan</Button>}
            <Button loading={busy} onClick={() => setStatus("completed")}><Check className="h-4 w-4" /> Tandai selesai</Button>
            <Button variant="secondary" loading={busy} onClick={() => { const reason = prompt("Alasan pembatalan:"); if (reason) setStatus("cancelled", reason); }}><XCircle className="h-4 w-4" /> Batalkan</Button>
            <Link href={`/transactions/${id}/edit`} className="nv-btn-secondary"><Pencil className="h-4 w-4" /> Edit</Link>
          </div>
        </section>
      )}

      {canRefund && (
        <section className="nv-card p-6">
          <h2 className="font-bold text-navy">Pengembalian dana</h2>
          <p className="mt-1 text-xs text-ink-secondary">Catat pengembalian penuh atau sebagian. Tidak boleh melebihi nominal asli.</p>
          <form onSubmit={submitRefund} className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input className="nv-input" inputMode="numeric" required placeholder="Nominal (Rp)" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} aria-label="Nominal pengembalian" />
              <input className="nv-input" required maxLength={240} placeholder="Alasan" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} aria-label="Alasan pengembalian" />
            </div>
            <Button type="submit" variant="secondary" loading={busy}><RotateCcw className="h-4 w-4" /> Catat pengembalian</Button>
          </form>
        </section>
      )}
    </div>
  );
}
