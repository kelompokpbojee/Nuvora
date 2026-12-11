"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { CheckCircle2, ClipboardCheck, Plus } from "lucide-react";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { formatIDR } from "@/lib/money";

interface Reconciliation {
  id: string; accountId: string; recordedBalance: number; externalBalance: number;
  difference: number; note: string | null; status: string; confirmedAt: string; createdAt: string;
}

export function ReconciliationPage() {
  const [items, setItems] = useState<Reconciliation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/reconciliations")
      .then((r) => r.json())
      .then((b) => setItems(b.reconciliations ?? []))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/accounts" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke akun</Link>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Rekonsiliasi</h1>
          <p className="mt-1 text-sm text-ink-secondary">Bandingkan saldo tercatat dengan saldo aktual dari penyedia.</p>
        </div>
        <Link href="/accounts/new" className="nv-btn-secondary text-sm"><Plus className="h-4 w-4" /> Kelola akun</Link>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!items ? <LoadingState /> : items.length === 0 ? (
        <EmptyState
          title="Belum ada rekonsiliasi"
          description="Rekonsiliasi membantu kamu menemukan selisih antara catatan di NUVORA dengan saldo di bank atau dompet."
          icon={<ClipboardCheck className="h-6 w-6" />}
        />
      ) : (
        <ul className="space-y-3">
          {items.map((r) => (
            <li key={r.id} className="nv-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-navy">Akun {r.accountId}</p>
                  <p className="text-xs text-ink-secondary">{new Date(r.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB</p>
                </div>
                <span className={clsx("nv-chip", r.difference === 0 ? "bg-emerald-light text-emerald-dark" : "bg-warning/10 text-warning")}>
                  <CheckCircle2 className="h-3.5 w-3.5" /> {r.difference === 0 ? "Sesuai" : "Disesuaikan"}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center text-sm">
                <div><p className="text-xs text-ink-secondary">Tercatat</p><p className="mt-1 font-semibold text-ink">{formatIDR(r.recordedBalance)}</p></div>
                <div><p className="text-xs text-ink-secondary">Eksternal</p><p className="mt-1 font-semibold text-ink">{formatIDR(r.externalBalance)}</p></div>
                <div><p className="text-xs text-ink-secondary">Selisih</p><p className="mt-1 font-bold text-navy">{formatIDR(r.difference)}</p></div>
              </div>
              {r.note && <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-ink-secondary">Catatan: {r.note}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
