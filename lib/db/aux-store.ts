import "server-only";

import { getDb, newId, nowISO } from "./client";
import { isSupabase } from "./driver";
import { appendAudit } from "./store";
import { getSupabaseUserClient } from "./supabase/client";

/** Auxiliary data operations used by notifications, export and deletion. */

export async function getNotifications(userId: string) {
  if (isSupabase()) {
    const supabase = await getSupabaseUserClient();
    const { data, error } = await supabase
      .from("notification_logs")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return (data ?? []).map((r: Record<string, any>) => ({
      id: r.id,
      kind: r.kind,
      title: r.title,
      body: r.body,
      read: !!r.read_at,
      createdAt: r.created_at,
    }));
  }

  const rows = getDb()
    .prepare(
      "SELECT * FROM notification_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
    )
    .all(userId) as Array<{
    id: string; kind: string; title: string; body: string | null;
    read_at: string | null; created_at: string;
  }>;
  return rows.map((r) => ({
    id: r.id, kind: r.kind, title: r.title, body: r.body,
    read: !!r.read_at, createdAt: r.created_at,
  }));
}

export async function markNotificationsRead(userId: string, id?: string): Promise<void> {
  if (isSupabase()) {
    const supabase = await getSupabaseUserClient();
    let query = supabase
      .from("notification_logs")
      .update({ read_at: nowISO() })
      .eq("user_id", userId);
    if (id) query = query.eq("id", id);
    else query = query.is("read_at", null);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return;
  }
  const db = getDb();
  if (id) {
    db.prepare(
      "UPDATE notification_logs SET read_at = ? WHERE id = ? AND user_id = ?",
    ).run(nowISO(), id, userId);
  } else {
    db.prepare(
      "UPDATE notification_logs SET read_at = ? WHERE user_id = ? AND read_at IS NULL",
    ).run(nowISO(), userId);
  }
}

const EXPORT_TABLES = [
  "profiles", "accounts", "categories", "transactions", "transfers", "refunds",
  "budgets", "reconciliations", "audit_logs", "notification_preferences",
  "user_consents", "connected_integrations", "savings_goals",
  "savings_contributions", "recurring_transactions",
] as const;

export async function exportUserData(userId: string): Promise<string> {
  const data: Record<string, unknown> = {
    exportedAt: nowISO(),
    timezone: "Asia/Jakarta",
    currency: "IDR",
  };

  if (isSupabase()) {
    const supabase = await getSupabaseUserClient();
    for (const table of EXPORT_TABLES) {
      const { data: rows, error } = await supabase
        .from(table)
        .select("*")
        .eq("user_id", userId);
      if (!error) data[table] = rows ?? [];
    }
    return JSON.stringify(data, null, 2);
  }

  const db = getDb();
  for (const table of EXPORT_TABLES) {
    try {
      data[table] = db.prepare(`SELECT * FROM ${table} WHERE user_id = ?`).all(userId);
    } catch {
      // Tabel tanpa kolom user_id dilewati.
    }
  }
  return JSON.stringify(data, null, 2);
}

export async function requestAccountDeletion(userId: string): Promise<string> {
  const scheduledAt = new Date(Date.now() + 30 * 86_400_000).toISOString();

  if (isSupabase()) {
    const supabase = await getSupabaseUserClient();
    const { data: existing } = await supabase
      .from("account_deletion_requests")
      .select("id")
      .eq("user_id", userId)
      .in("status", ["requested", "scheduled"])
      .maybeSingle();
    if (!existing) {
      const { error } = await supabase.from("account_deletion_requests").insert({
        id: newId(), user_id: userId, status: "scheduled",
        requested_at: nowISO(), scheduled_at: scheduledAt,
      });
      if (error) throw new Error(error.message);
    }
  } else {
    const db = getDb();
    const existing = db
      .prepare(
        "SELECT id FROM account_deletion_requests WHERE user_id = ? AND status IN ('requested','scheduled')",
      )
      .get(userId) as { id: string } | undefined;
    if (!existing) {
      db.prepare(
        `INSERT INTO account_deletion_requests (id,user_id,status,requested_at,scheduled_at)
         VALUES (?,?,'scheduled',?,?)`,
      ).run(newId(), userId, nowISO(), scheduledAt);
    }
  }

  await appendAudit({
    userId,
    entityType: "account_deletion",
    entityId: userId,
    action: "requested",
    summary: "Permintaan penghapusan akun diajukan; periode tunggu 30 hari.",
  });
  return scheduledAt;
}
