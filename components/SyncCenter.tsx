"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  CloudUpload,
  Loader2,
  RefreshCw,
  Wifi,
} from "lucide-react";
import clsx from "clsx";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState } from "@/components/States";
import { useToast } from "@/components/Toast";
import {
  acceptServer,
  flushQueue,
  overwriteServer,
  queueCounts,
  readQueue,
  SYNC_EVENT,
  type QueuedOperation,
} from "@/lib/offline/queue";
import { formatIDR } from "@/lib/money";

const labels: Record<QueuedOperation["status"], string> = {
  local: "Tersimpan Secara Lokal",
  pending: "Menunggu Sinkronisasi",
  failed: "Sinkronisasi Gagal",
  conflict: "Konflik",
};

const styles: Record<QueuedOperation["status"], string> = {
  local: "bg-slate-100 text-ink-secondary",
  pending: "bg-warning/10 text-warning",
  failed: "bg-danger/10 text-danger",
  conflict: "bg-danger/10 text-danger",
};

export function useSyncStatus() {
  const [counts, setCounts] = useState(() => queueCounts());
  const [online, setOnline] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const update = () => setCounts(queueCounts());
    const onOnline = () => { setOnline(true); void flushQueue().then(update); };
    const onOffline = () => setOnline(false);
    update();
    window.addEventListener(SYNC_EVENT, update);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener(SYNC_EVENT, update);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);
  return { counts, online };
}

export function SyncBanner() {
  const { counts, online } = useSyncStatus();
  if (online && counts.total === 0) return null;
  return (
    <Link
      href="/sync"
      className={clsx(
        "mb-4 flex items-center gap-3 rounded-xl border px-4 py-3 text-xs font-semibold",
        !online
          ? "border-warning/30 bg-warning/10 text-warning"
          : counts.conflicts > 0
            ? "border-danger/30 bg-danger/5 text-danger"
            : "border-emerald/30 bg-emerald-light text-emerald-dark",
      )}
      role="status"
    >
      {!online ? <CloudOff className="h-4 w-4" /> : counts.conflicts > 0 ? <AlertTriangle className="h-4 w-4" /> : <CloudUpload className="h-4 w-4" />}
      <span className="flex-1">
        {!online
          ? "Kamu sedang offline. Catatan akan disimpan lokal dan disinkronisasi nanti."
          : counts.conflicts > 0
            ? `${counts.conflicts} catatan perlu penyelesaian konflik.`
            : `${counts.total} catatan menunggu sinkronisasi.`}
      </span>
      <span className="underline underline-offset-2">Lihat</span>
    </Link>
  );
}

interface SyncCenterPageProps {}

export function SyncCenterPage(_props: SyncCenterPageProps) {
  const toast = useToast();
  const [queue, setQueue] = useState<QueuedOperation[]>([]);
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);
  const [health, setHealth] = useState<{ serverTime: string; driver: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    setQueue(readQueue());
    setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
  }, []);

  useEffect(() => {
    refresh();
    fetch("/api/health").then((r) => r.json()).then(setHealth).catch(() => undefined);
    const onEvent = () => refresh();
    window.addEventListener(SYNC_EVENT, onEvent);
    window.addEventListener("online", onEvent);
    window.addEventListener("offline", onEvent);
    return () => {
      window.removeEventListener(SYNC_EVENT, onEvent);
      window.removeEventListener("online", onEvent);
      window.removeEventListener("offline", onEvent);
    };
  }, [refresh]);

  async function sync() {
    setBusy(true);
    setError(null);
    const result = await flushQueue();
    refresh();
    if (result.conflicts > 0) toast(`${result.conflicts} konflik perlu diputuskan.`, "error");
    else if (result.failed > 0) toast(`${result.failed} gagal, akan dicoba lagi.`, "error");
    else if (result.synced > 0) toast(`${result.synced} catatan tersinkronisasi.`);
    else toast("Semua catatan sudah tersinkronisasi.", "info");
    setBusy(false);
  }

  function resolve(op: QueuedOperation, mode: "server" | "local") {
    if (mode === "server") acceptServer(op.clientId);
    else overwriteServer(op.clientId);
    toast(mode === "server" ? "Menggunakan versi server." : "Akan ditimpa dengan versi lokal.");
    refresh();
    if (mode === "local") void sync();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/" className="text-sm font-semibold text-ink-secondary hover:text-ink">← Kembali ke beranda</Link>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-navy">Sinkronisasi</h1>
        <p className="mt-1 text-sm text-ink-secondary">Catatan offline tersimpan aman dan dikirim ulang otomatis dengan idempotensi.</p>
      </div>

      <section className="nv-card flex flex-wrap items-center gap-4 p-5">
        <span className={clsx("flex h-11 w-11 items-center justify-center rounded-xl", online ? "bg-emerald-light text-emerald" : "bg-warning/10 text-warning")}>
          {online ? <Wifi className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink">{online ? "Terhubung" : "Offline"}</p>
          <p className="text-[11px] text-ink-secondary">
            {health ? `Server: ${new Date(health.serverTime).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB · driver ${health.driver}` : "Menunggu status server..."}
          </p>
        </div>
        <Button onClick={sync} loading={busy} disabled={!online}>
          <RefreshCw className="h-4 w-4" /> Sinkronisasi sekarang
        </Button>
      </section>

      {error && <ErrorState message={error} />}

      <section className="nv-card p-5">
        <h2 className="font-bold text-navy">Antrean lokal ({queue.length})</h2>
        {queue.length === 0 ? (
          <div className="mt-3">
            <EmptyState
              title="Tidak ada catatan tertunda"
              description="Semua transaksi sudah tersinkronisasi dengan server."
              icon={<CheckCircle2 className="h-6 w-6" />}
            />
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100">
            {queue.map((op) => (
              <li key={op.clientId} className="py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {String(op.payload.description ?? "Transaksi")} · {formatIDR(Number(op.payload.amount ?? 0))}
                    </span>
                    <span className="block text-[11px] text-ink-secondary">
                      {String(op.kind)} · percobaan {op.attempts} · {new Date(op.createdAt).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}
                    </span>
                  </span>
                  <span className={clsx("nv-chip", styles[op.status])}>{labels[op.status]}</span>
                </div>
                {op.error && <p className="mt-1.5 text-xs text-danger">{op.error}</p>}
                {op.status === "conflict" && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" onClick={() => resolve(op, "server")}>Gunakan versi server</Button>
                    <Button size="sm" onClick={() => resolve(op, "local")}>Timpa dengan versi lokal</Button>
                  </div>
                )}
                {op.status === "failed" && (
                  <p className="mt-1.5 text-[11px] text-ink-secondary">Akan dicoba kembali otomatis saat jaringan tersedia.</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 text-xs leading-relaxed text-ink-secondary">
        <p className="font-bold text-ink">Status sinkronisasi</p>
        <ul className="mt-2 space-y-1">
          <li><strong>Tersimpan Secara Lokal</strong> — tersimpan di perangkat, belum dikirim.</li>
          <li><strong>Menunggu Sinkronisasi</strong> — dalam antrean pengiriman.</li>
          <li><strong>Tersinkronisasi</strong> — diterima server dengan idempotensi.</li>
          <li><strong>Sinkronisasi Gagal</strong> — akan dicoba ulang otomatis.</li>
          <li><strong>Konflik</strong> — versi server berubah; kamu yang memutuskan.</li>
        </ul>
        <p className="mt-3">Data sensitif tidak disimpan di localStorage. Server menggunakan stempel waktu UTC dan nomor versi sebagai otoritas.</p>
      </section>
    </div>
  );
}
