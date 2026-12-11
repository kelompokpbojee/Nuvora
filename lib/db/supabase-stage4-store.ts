import "server-only";

import { getSupabaseUserClient, getSupabaseAdminClient } from "./supabase/client";
import { newId, nowISO } from "./client";
import type { SyncOperation } from "./sqlite-stage4-store";

type Row = Record<string, any>;

const mapOp = (r: Row): SyncOperation => ({
  id: r.id,
  userId: r.user_id,
  clientId: r.client_id,
  kind: r.kind,
  status: r.status,
  resultJson: r.result_json ? JSON.stringify(r.result_json) : null,
  attempts: r.attempts,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function recordSyncOperation(input: {
  userId: string;
  clientId: string;
  kind: string;
  status: SyncOperation["status"];
  resultJson?: string | null;
  attempts?: number;
}): Promise<SyncOperation> {
  const supabase = await getSupabaseUserClient();
  const parsed = input.resultJson ? JSON.parse(input.resultJson) : null;
  const { data, error } = await supabase
    .from("sync_operations")
    .upsert(
      {
        id: newId(),
        user_id: input.userId,
        client_id: input.clientId,
        kind: input.kind,
        status: input.status,
        result_json: parsed,
        attempts: input.attempts ?? 0,
        updated_at: nowISO(),
      },
      { onConflict: "user_id,client_id" },
    )
    .select()
    .single();
  if (error) throw new Error(error.message);
  return mapOp(data as Row);
}

export async function getSyncOperation(
  userId: string, clientId: string,
): Promise<SyncOperation | null> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase
    .from("sync_operations")
    .select("*")
    .eq("user_id", userId)
    .eq("client_id", clientId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapOp(data as Row) : null;
}

export async function listSyncOperations(
  userId: string, limit = 100,
): Promise<SyncOperation[]> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase
    .from("sync_operations")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map((r) => mapOp(r));
}

/** Observability data contains no financial details; stored via server-only client. */
export async function appendObservability(input: {
  userId?: string | null;
  kind: string;
  message: string;
  detail?: string | null;
}): Promise<void> {
  const admin = getSupabaseAdminClient();
  const { error } = await admin.from("observability_events").insert({
    id: newId(),
    user_id: input.userId ?? null,
    kind: input.kind,
    message: input.message.slice(0, 500),
    detail: input.detail?.slice(0, 1000) ?? null,
    created_at: nowISO(),
  });
  if (error) throw new Error(error.message);
}

export async function listObservability(limit = 100) {
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin
    .from("observability_events")
    .select("id,user_id,kind,message,detail,created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
}
