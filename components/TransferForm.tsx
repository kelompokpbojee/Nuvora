"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Info } from "lucide-react";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/States";
import { useToast } from "@/components/Toast";
import type { Account } from "@/types/domain";

export function TransferForm() {
  const router = useRouter();
  const toast = useToast();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  const [form, setForm] = useState({ fromAccountId: "", toAccountId: "", amount: "", description: "", occurredAt: today });

  useEffect(() => {
    fetch("/api/accounts").then((r) => r.json()).then((body) => {
      const list = body.accounts ?? [];
      setAccounts(list);
      if (list.length >= 2) setForm((f) => ({ ...f, fromAccountId: list[0].id, toAccountId: list[1].id }));
    });
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({
        ...form,
        description: form.description || null,
        occurredAt: new Date(`${form.occurredAt}T12:00:00+07:00`).toISOString(),
      }),
    });
    const body = await res.json();
    if (res.ok) {
      toast("Transfer internal berhasil dicatat.");
      router.push("/accounts");
      router.refresh();
    } else {
      setError(body.error ?? "Gagal mencatat transfer.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link href="/accounts" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke akun</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Transfer antar akun</h1>
        <p className="mt-1 text-sm text-ink-secondary">Pindahkan dana antar akun milikmu sendiri.</p>
      </div>
      <div className="flex gap-3 rounded-xl border border-navy/10 bg-navy/5 p-4 text-xs text-ink-secondary">
        <Info className="h-4 w-4 shrink-0 text-navy" />
        Transfer internal tidak dihitung sebagai pemasukan atau pengeluaran dan tidak mengubah total saldo gabunganmu.
      </div>
      {error && <ErrorState message={error} compact />}
      {accounts.length < 2 ? (
        <div className="nv-card p-6 text-sm text-ink-secondary">
          Kamu membutuhkan minimal dua akun untuk melakukan transfer.{" "}
          <Link href="/accounts/new" className="font-semibold text-emerald hover:underline">Tambah akun</Link>.
        </div>
      ) : (
        <form onSubmit={submit} className="nv-card space-y-5 p-6">
          <div className="grid gap-5 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
            <div>
              <label className="nv-label" htmlFor="from">Dari akun</label>
              <select id="from" className="nv-input" value={form.fromAccountId} onChange={(e) => setForm((f) => ({ ...f, fromAccountId: e.target.value }))}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
            <span className="hidden h-11 w-11 items-center justify-center text-ink-secondary sm:flex"><ArrowRight className="h-5 w-5" /></span>
            <div>
              <label className="nv-label" htmlFor="to">Ke akun</label>
              <select id="to" className="nv-input" value={form.toAccountId} onChange={(e) => setForm((f) => ({ ...f, toAccountId: e.target.value }))}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="nv-label" htmlFor="amount">Nominal (Rp)</label>
            <input id="amount" className="nv-input text-xl font-bold" inputMode="numeric" required placeholder="0" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="nv-label" htmlFor="date">Tanggal</label>
              <input id="date" type="date" className="nv-input" required value={form.occurredAt} onChange={(e) => setForm((f) => ({ ...f, occurredAt: e.target.value }))} />
            </div>
            <div>
              <label className="nv-label" htmlFor="desc">Deskripsi (opsional)</label>
              <input id="desc" className="nv-input" value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
          </div>
          <Button type="submit" fullWidth loading={loading}>Catat transfer</Button>
        </form>
      )}
    </div>
  );
}
