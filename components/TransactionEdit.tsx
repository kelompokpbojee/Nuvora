"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import { ErrorState, LoadingState } from "@/components/States";
import { useToast } from "@/components/Toast";
import type { Account, Category, Transaction } from "@/types/domain";

export function TransactionEdit({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [form, setForm] = useState({
    amount: "", description: "", accountId: "", categoryId: "", occurredAt: "", paymentMethod: "", note: "",
  });

  useEffect(() => {
    Promise.all([
      fetch(`/api/transactions/${id}`).then((r) => r.json()),
      fetch("/api/accounts").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
    ]).then(([detail, a, c]) => {
      const t = detail.transaction as Transaction | undefined;
      if (t) {
        setForm({
          amount: String(t.amount),
          description: t.description,
          accountId: t.accountId,
          categoryId: t.categoryId ?? "",
          occurredAt: t.occurredAt.slice(0, 10),
          paymentMethod: t.paymentMethod ?? "",
          note: t.note ?? "",
        });
      }
      setAccounts(a.accounts ?? []);
      setCategories(c.categories ?? []);
    });
  }, [id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/transactions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        categoryId: form.categoryId || null,
        paymentMethod: form.paymentMethod || null,
        note: form.note || null,
        occurredAt: new Date(`${form.occurredAt}T12:00:00+07:00`).toISOString(),
      }),
    });
    const body = await res.json();
    if (res.ok) {
      toast("Transaksi diperbarui.");
      router.push(`/transactions/${id}`);
      router.refresh();
    } else {
      setError(body.error ?? "Gagal memperbarui transaksi.");
      setLoading(false);
    }
  }

  if (!form.occurredAt) return <LoadingState />;

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link href={`/transactions/${id}`} className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke detail</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Edit transaksi</h1>
        <p className="mt-1 text-sm text-ink-secondary">Perubahan tercatat dalam riwayat audit.</p>
      </div>
      {error && <ErrorState message={error} compact />}
      <form onSubmit={submit} className="nv-card space-y-5 p-6">
        <div>
          <label className="nv-label" htmlFor="amount">Nominal (Rp)</label>
          <input id="amount" className="nv-input text-xl font-bold" inputMode="numeric" required value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
        </div>
        <div>
          <label className="nv-label" htmlFor="description">Deskripsi</label>
          <input id="description" className="nv-input" required value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
        </div>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label className="nv-label" htmlFor="account">Akun</label>
            <select id="account" className="nv-input" value={form.accountId} onChange={(e) => setForm((f) => ({ ...f, accountId: e.target.value }))}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="nv-label" htmlFor="category">Kategori</label>
            <select id="category" className="nv-input" value={form.categoryId} onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}>
              <option value="">Tanpa kategori</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label className="nv-label" htmlFor="date">Tanggal</label>
          <input id="date" type="date" className="nv-input" required value={form.occurredAt} onChange={(e) => setForm((f) => ({ ...f, occurredAt: e.target.value }))} />
        </div>
        <Button type="submit" fullWidth loading={loading}>Simpan perubahan</Button>
      </form>
    </div>
  );
}
