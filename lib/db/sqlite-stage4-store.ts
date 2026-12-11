import "server-only";

import { getDb, newId, nowISO } from "./client";

export interface SyncOperation {
  id: string;
  userId: string;
  clientId: string;
  kind: string;
  status: "pending" | "synced" | "conflict" | "failed";
  resultJson: string | null;
  attempts: number;
  createdAt: string;
  updatedAt: string;
}

export function recordSyncOperation(input: {
  userId: string;
  clientId: string;
  kind: string;
  status: SyncOperation["status"];
  resultJson?: string | null;
  attempts?: number;
}): SyncOperation {
  const db = getDb();
  const ts = nowISO();
  db.prepare(
    `INSERT INTO sync_operations
      (id,user_id,client_id,kind,status,result_json,attempts,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?)
     ON CONFLICT(user_id,client_id) DO UPDATE SET
       status=excluded.status, result_json=excluded.result_json,
       attempts=excluded.attempts, updated_at=excluded.updated_at`,
  ).run(
    newId("sync_"),
    input.userId,
    input.clientId,
    input.kind,
    input.status,
    input.resultJson ?? null,
    input.attempts ?? 0,
    ts,
    ts,
  );
  return getSyncOperation(input.userId, input.clientId)!;
}

export function getSyncOperation(userId: string, clientId: string): SyncOperation | null {
  const r = getDb()
    .prepare("SELECT * FROM sync_operations WHERE user_id = ? AND client_id = ?")
    .get(userId, clientId) as Record<string, any> | undefined;
  return r ? mapOp(r) : null;
}

export function listSyncOperations(userId: string, limit = 100): SyncOperation[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM sync_operations WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
    )
    .all(userId, limit) as Array<Record<string, any>>;
  return rows.map(mapOp);
}

function mapOp(r: Record<string, any>): SyncOperation {
  return {
    id: r.id,
    userId: r.user_id,
    clientId: r.client_id,
    kind: r.kind,
    status: r.status,
    resultJson: r.result_json,
    attempts: r.attempts,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function appendObservability(input: {
  userId?: string | null;
  kind: string;
  message: string;
  detail?: string | null;
}): void {
  getDb()
    .prepare(
      `INSERT INTO observability_events (id,user_id,kind,message,detail,created_at)
       VALUES (?,?,?,?,?,?)`,
    )
    .run(
      newId("obs_"),
      input.userId ?? null,
      input.kind,
      input.message.slice(0, 500),
      input.detail?.slice(0, 1000) ?? null,
      nowISO(),
    );
}

export function listObservability(limit = 100) {
  return getDb()
    .prepare(
      "SELECT id,user_id,kind,message,detail,created_at FROM observability_events ORDER BY created_at DESC LIMIT ?",
    )
    .all(limit) as Array<{
    id: string; user_id: string | null; kind: string;
    message: string; detail: string | null; created_at: string;
  }>;
}
