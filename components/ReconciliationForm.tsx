"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Info } from "lucide-react";
import { Button } from "@/components/Button";
import { ErrorState } from "@/components/States";
import { useToast } from "@/components/Toast";
import type { Account } from "@/types/domain";

export function ReconciliationForm() {
  const router = useRouter();
  const toast = useToast();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ accountId: "", externalBalance: "", note: "", adjustmentReason: "" });

  useEffect(() => {
    fetch("/api/accounts").then((r) => r.json()).then((b) => {
      const list = b.accounts ?? [];
      setAccounts(list);
      if (list[0]) setForm((f) => ({ ...f, accountId: list[0].id }));
    });
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/reconciliations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, note: form.note || null }),
    });
    const body = await res.json();
    if (res.ok) {
      toast("Rekonsiliasi dikonfirmasi dan tercatat di audit.");
      router.push("/reconciliations");
      router.refresh();
    } else {
      setError(body.error ?? "Gagal menyimpan rekonsiliasi.");
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link href="/reconciliations" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke rekonsiliasi</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Rekonsiliasi saldo</h1>
        <p className="mt-1 text-sm text-ink-secondary">Masukkan saldo aktual dari bank atau dompet digitalmu.</p>
      </div>
      <div className="flex gap-3 rounded-xl border border-navy/10 bg-navy/5 p-4 text-xs text-ink-secondary">
        <Info className="h-4 w-4 shrink-0 text-navy" />
        Selisih akan dicatat sebagai penyesuaian eksplisit dengan alasan dan stempel waktu. Riwayat transaksi lama tidak diubah diam-diam.
      </div>
      {error && <ErrorState message={error} compact />}
      <form onSubmit={submit} className="nv-card space-y-5 p-6">
        <div>
          <label className="nv-label" htmlFor="account">Akun</label>
          <select id="account" className="nv-input" required value={form.accountId} onChange={(e) => setForm((f) => ({ ...f, accountId: e.target.value }))}>
            <option value="">Pilih akun</option>
            {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <div>
          <label className="nv-label" htmlFor="balance">Saldo aktual (Rp)</label>
          <input id="balance" className="nv-input text-xl font-bold" inputMode="numeric" required placeholder="0" value={form.externalBalance} onChange={(e) => setForm((f) => ({ ...f, externalBalance: e.target.value }))} />
          <p className="mt-1.5 text-xs text-ink-secondary">Contoh: 3500000 atau 3.500.000</p>
        </div>
        <div>
          <label className="nv-label" htmlFor="reason">Alasan penyesuaian</label>
          <input id="reason" className="nv-input" required maxLength={240} placeholder="Contoh: Selisih dari mutasi bank" value={form.adjustmentReason} onChange={(e) => setForm((f) => ({ ...f, adjustmentReason: e.target.value }))} />
        </div>
        <div>
          <label className="nv-label" htmlFor="note">Catatan (opsional)</label>
          <textarea id="note" className="nv-input min-h-20" value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} />
        </div>
        <Button type="submit" fullWidth loading={loading}>Konfirmasi rekonsiliasi</Button>
      </form>
    </div>
  );
}
