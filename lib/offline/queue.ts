/**
 * Offline mutation queue.
 *
 * Operations are stored in localStorage (never financial secrets) and replayed
 * through /api/sync with a stable clientId, which the server uses as an
 * idempotency key. Server timestamps and versions are authoritative.
 */

export type QueueStatus = "local" | "pending" | "failed" | "conflict";

export interface QueuedOperation {
  clientId: string;
  kind: "transaction.create" | "transaction.update";
  payload: Record<string, unknown>;
  id?: string;
  expectedVersion?: number;
  createdAt: string;
  attempts: number;
  status: QueueStatus;
  error?: string;
  server?: Record<string, unknown>;
}

const KEY = "nuvora_offline_queue_v1";
export const SYNC_EVENT = "nuvora:sync-change";

function notify() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(SYNC_EVENT));
}

export function readQueue(): QueuedOperation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as QueuedOperation[]) : [];
  } catch {
    return [];
  }
}

export function writeQueue(ops: QueuedOperation[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(ops.slice(0, 100)));
  notify();
}

export function enqueue(op: Omit<QueuedOperation, "createdAt" | "attempts" | "status">): QueuedOperation {
  const queued: QueuedOperation = {
    ...op,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: "local",
  };
  writeQueue([...readQueue().filter((o) => o.clientId !== op.clientId), queued]);
  return queued;
}

export function updateOperation(clientId: string, patch: Partial<QueuedOperation>): void {
  writeQueue(readQueue().map((o) => (o.clientId === clientId ? { ...o, ...patch } : o)));
}

export function removeOperation(clientId: string): void {
  writeQueue(readQueue().filter((o) => o.clientId !== clientId));
}

export function clearConflicts(): void {
  writeQueue(readQueue().filter((o) => o.status !== "conflict"));
}

export interface FlushResult {
  synced: number;
  cached: number;
  failed: number;
  conflicts: number;
}

/** Replay pending operations. Safe to call repeatedly. */
export async function flushQueue(): Promise<FlushResult> {
  const result: FlushResult = { synced: 0, cached: 0, failed: 0, conflicts: 0 };
  const queue = readQueue();
  if (queue.length === 0) return result;
  if (typeof navigator !== "undefined" && !navigator.onLine) return result;

  const pending = queue.filter((o) => o.status !== "conflict");
  const operations = pending.map((o) => ({
    kind: o.kind,
    clientId: o.clientId,
    payload: o.payload,
    ...(o.kind === "transaction.update"
      ? { id: o.id, expectedVersion: o.expectedVersion ?? 1 }
      : {}),
  }));

  try {
    const response = await fetch("/api/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ operations }),
    });
    if (!response.ok) throw new Error("Sinkronisasi gagal.");
    const body = (await response.json()) as {
      results: Array<{
        clientId: string;
        status: "synced" | "conflict" | "failed" | "cached";
        id?: string;
        server?: Record<string, unknown>;
        error?: string;
      }>;
      serverTime: string;
    };

    let current = readQueue();
    for (const r of body.results) {
      const op = current.find((o) => o.clientId === r.clientId);
      if (!op) continue;
      if (r.status === "synced" || r.status === "cached") {
        current = current.filter((o) => o.clientId !== r.clientId);
        if (r.status === "synced") result.synced++;
        else result.cached++;
      } else if (r.status === "conflict") {
        current = current.map((o) =>
          o.clientId === r.clientId
            ? { ...o, status: "conflict" as const, error: r.error, server: r.server, attempts: o.attempts + 1 }
            : o,
        );
        result.conflicts++;
      } else {
        current = current.map((o) =>
          o.clientId === r.clientId
            ? { ...o, status: "failed" as const, error: r.error, attempts: o.attempts + 1 }
            : o,
        );
        result.failed++;
      }
    }
    writeQueue(current);
  } catch {
    writeQueue(
      readQueue().map((o) => ({
        ...o,
        status: "failed" as const,
        error: "Tidak dapat terhubung ke server.",
        attempts: o.attempts + 1,
      })),
    );
    result.failed = pending.length;
  }
  return result;
}

/** Resolve a conflict by accepting the server copy. */
export function acceptServer(clientId: string): void {
  removeOperation(clientId);
}

/** Resolve by replaying with the server's current version. */
export function overwriteServer(clientId: string): void {
  updateOperation(clientId, {
    status: "pending",
    expectedVersion: undefined,
    error: undefined,
    server: undefined,
  });
}

export function queueCounts() {
  const ops = readQueue();
  return {
    total: ops.length,
    pending: ops.filter((o) => o.status === "local" || o.status === "pending").length,
    failed: ops.filter((o) => o.status === "failed").length,
    conflicts: ops.filter((o) => o.status === "conflict").length,
  };
}
