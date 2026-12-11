"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { History, ShieldCheck } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";

interface Entry {
  id: string; entityType: string; action: string; summary: string; createdAt: string;
}

export function AuditLogPage() {
  const [items, setItems] = useState<Entry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/audit")
      .then((r) => r.json())
      .then((b) => setItems(b.audit ?? []))
      .catch((e: Error) => setError(e.message));
  }, []);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/privacy" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke privasi</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Jejak Audit</h1>
        <p className="mt-1 text-sm text-ink-secondary">Catatan perubahan penting pada akunmu.</p>
      </div>

      {error && <ErrorState message={error} />}
      {!items ? <LoadingState /> : items.length === 0 ? (
        <EmptyState title="Belum ada aktivitas" description="Perubahan pada akun, transaksi, dan anggaran akan tercatat di sini." icon={<History className="h-6 w-6" />} />
      ) : (
        <ul className="nv-card divide-y divide-slate-100 overflow-hidden">
          {items.map((entry) => (
            <li key={entry.id} className="flex gap-3 p-4">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-ink-secondary"><ShieldCheck className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{entry.summary}</p>
                <p className="text-[11px] text-ink-secondary">{entry.entityType} · {entry.action} · {new Date(entry.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
