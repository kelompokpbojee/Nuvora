"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, BellRing, CheckCheck, Info } from "lucide-react";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { useToast } from "@/components/Toast";

interface Notification {
  id: string; kind: string; title: string; body: string | null; read: boolean; createdAt: string;
}

export function NotificationsPage() {
  const toast = useToast();
  const [items, setItems] = useState<Notification[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    fetch("/api/notifications")
      .then((r) => r.json())
      .then((b) => setItems(b.notifications ?? []))
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => {
    load();
    const refresh = () => load();
    window.addEventListener("nuvora:notifications", refresh);
    return () => window.removeEventListener("nuvora:notifications", refresh);
  }, [load]);

  async function markAll() {
    const res = await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
    if (res.ok) { toast("Semua notifikasi ditandai dibaca."); load(); }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href="/profile" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke profil</Link>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Notifikasi</h1>
          <p className="mt-1 text-sm text-ink-secondary">Peringatan anggaran, tagihan, dan status sinkronisasi.</p>
        </div>
        {items && items.some((n) => !n.read) && <Button variant="secondary" size="sm" onClick={markAll}><CheckCheck className="h-4 w-4" /> Tandai dibaca</Button>}
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!items ? <LoadingState /> : items.length === 0 ? (
        <EmptyState
          title="Belum ada notifikasi"
          description="Peringatan akan muncul saat kamu menetapkan anggaran atau memiliki transaksi yang perlu diperhatikan. Notifikasi cerdas tersedia pada tahap lanjutan."
          icon={<Bell className="h-6 w-6" />}
        />
      ) : (
        <ul className="nv-card divide-y divide-slate-100 overflow-hidden">
          {items.map((n) => (
            <li key={n.id} className={`flex gap-3 p-4 ${n.read ? "" : "bg-emerald-light/20"}`}>
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-emerald shadow-sm"><BellRing className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{n.title}</p>
                {n.body && <p className="mt-0.5 text-xs text-ink-secondary">{n.body}</p>}
                <p className="mt-1 text-[10px] text-ink-secondary">{new Date(n.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</p>
              </div>
              {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-emerald" />}
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-4 text-xs text-ink-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        Notifikasi cerdas dengan jam tenang, frekuensi, dan pencegahan duplikat akan tersedia pada tahap lanjutan. Saat ini hanya riwayat notifikasi yang ditampilkan.
      </div>
    </div>
  );
}
