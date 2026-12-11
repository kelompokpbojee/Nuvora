import "server-only";

import { getSupabaseUserClient } from "./supabase/client";
import { newId, nowISO } from "./client";
import type {
  SavingsGoal, SavingsContribution, NotificationPreferences, AiUsage,
} from "./sqlite-stage5-store";

type Row = Record<string, any>;

async function all(table: string, userId: string, filters: Record<string, unknown> = {}, order?: string) {
  const supabase = await getSupabaseUserClient();
  let q = supabase.from(table).select("*").eq("user_id", userId);
  for (const [k, v] of Object.entries(filters)) if (v !== undefined && v !== null) q = q.eq(k, v);
  if (order) q = q.order(order, { ascending: false });
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as Row[];
}

async function insert(table: string, values: Row): Promise<Row> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.from(table).insert(values).select().single();
  if (error) throw new Error(error.message);
  return data as Row;
}

const mapGoal = (r: Row): SavingsGoal => ({
  id: r.id, userId: r.user_id, name: r.name, targetAmount: Number(r.target_amount),
  targetDate: r.target_date, isArchived: !!r.is_archived,
  createdAt: r.created_at, updatedAt: r.updated_at,
});

export async function listSavingsGoals(userId: string): Promise<SavingsGoal[]> {
  const rows = await all("savings_goals", userId, { is_archived: false }, "created_at");
  return rows.map(mapGoal);
}

export async function getSavingsGoal(userId: string, id: string): Promise<SavingsGoal | null> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.from("savings_goals").select("*")
    .eq("user_id", userId).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapGoal(data as Row) : null;
}

export async function createSavingsGoal(input: {
  userId: string; name: string; targetAmount: number; targetDate: string | null;
}): Promise<SavingsGoal> {
  const row = await insert("savings_goals", {
    id: newId(), user_id: input.userId, name: input.name,
    target_amount: input.targetAmount, target_date: input.targetDate, created_at: nowISO(), updated_at: nowISO(),
  });
  return mapGoal(row);
}

export async function updateSavingsGoal(
  userId: string, id: string,
  patch: { name: string; targetAmount: number; targetDate: string | null },
): Promise<void> {
  const supabase = await getSupabaseUserClient();
  const { error } = await supabase.from("savings_goals").update({
    name: patch.name, target_amount: patch.targetAmount,
    target_date: patch.targetDate, updated_at: nowISO(),
  }).eq("user_id", userId).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function archiveSavingsGoal(userId: string, id: string): Promise<void> {
  const supabase = await getSupabaseUserClient();
  const { error } = await supabase.from("savings_goals")
    .update({ is_archived: true, updated_at: nowISO() }).eq("user_id", userId).eq("id", id);
  if (error) throw new Error(error.message);
}

const mapContribution = (r: Row): SavingsContribution => ({
  id: r.id, goalId: r.goal_id, userId: r.user_id, amount: Number(r.amount),
  note: r.note, kind: r.kind, createdAt: r.created_at,
});

export async function addSavingsContribution(input: {
  userId: string; goalId: string; amount: number; note: string | null;
  kind: "tracked" | "verified_transfer";
}): Promise<SavingsContribution> {
  const row = await insert("savings_contributions", {
    id: newId(), goal_id: input.goalId, user_id: input.userId, amount: input.amount,
    note: input.note, kind: input.kind, created_at: nowISO(),
  });
  return mapContribution(row);
}

export async function listSavingsContributions(
  userId: string, goalId?: string,
): Promise<SavingsContribution[]> {
  const rows = await all("savings_contributions", userId, { goal_id: goalId }, "created_at");
  return rows.map(mapContribution);
}

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.from("notification_preferences").select("*")
    .eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  const r = (data ?? {}) as Row;
  return {
    budgetAlerts: r.budget_alerts !== false,
    billReminders: r.bill_reminders !== false,
    weeklySummary: r.weekly_summary !== false,
    unusualExpense: r.unusual_expense !== false,
    savingReminder: r.saving_reminder !== false,
    syncStatus: r.sync_status !== false,
    frequency: r.frequency ?? "harian",
    quietStart: r.quiet_start ?? null,
    quietEnd: r.quiet_end ?? null,
  };
}

export async function updateNotificationPreferences(
  userId: string, patch: Partial<NotificationPreferences>,
): Promise<void> {
  const map: Record<string, string> = {
    budgetAlerts: "budget_alerts", billReminders: "bill_reminders",
    weeklySummary: "weekly_summary", unusualExpense: "unusual_expense",
    savingReminder: "saving_reminder", syncStatus: "sync_status",
    frequency: "frequency", quietStart: "quiet_start", quietEnd: "quiet_end",
  };
  const values: Row = { updated_at: nowISO() };
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined && map[key]) values[map[key]] = value;
  }
  const supabase = await getSupabaseUserClient();
  const { error } = await supabase.from("notification_preferences")
    .update(values).eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function insertNotification(input: {
  userId: string; kind: string; title: string; body: string; dedupeKey: string;
}): Promise<{ id: string } | null> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.from("notification_logs").insert({
    id: newId(), user_id: input.userId, kind: input.kind, title: input.title,
    body: input.body, dedupe_key: input.dedupeKey, created_at: nowISO(),
  }).select("id").single();
  if (error) return null;
  return { id: data.id as string };
}

export async function getAiUsage(userId: string, period: string): Promise<AiUsage | null> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.from("ai_usage").select("*")
    .eq("user_id", userId).eq("period", period).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const r = data as Row;
  return {
    userId: r.user_id, period: r.period, requests: r.requests,
    tokensIn: r.tokens_in, tokensOut: r.tokens_out, costEstimate: r.cost_estimate,
  };
}

export async function recordAiUsage(input: {
  userId: string; period: string; tokensIn: number; tokensOut: number; costEstimate: number;
}): Promise<void> {
  const current = await getAiUsage(input.userId, input.period);
  const supabase = await getSupabaseUserClient();
  if (current) {
    const { error } = await supabase.from("ai_usage").update({
      requests: current.requests + 1,
      tokens_in: current.tokensIn + input.tokensIn,
      tokens_out: current.tokensOut + input.tokensOut,
      cost_estimate: current.costEstimate + input.costEstimate,
      updated_at: nowISO(),
    }).eq("user_id", input.userId).eq("period", input.period);
    if (error) throw new Error(error.message);
  } else {
    await insert("ai_usage", {
      user_id: input.userId, period: input.period, requests: 1,
      tokens_in: input.tokensIn, tokens_out: input.tokensOut,
      cost_estimate: input.costEstimate, created_at: nowISO(), updated_at: nowISO(),
    });
  }
}

export async function saveAiRequest(input: {
  userId: string; question: string; answer: string; basis: string;
}): Promise<void> {
  await insert("ai_requests", {
    id: newId(), user_id: input.userId, question: input.question.slice(0, 500),
    answer: input.answer.slice(0, 4000), basis: input.basis.slice(0, 1000), created_at: nowISO(),
  });
}

export async function listAiRequests(userId: string, limit = 20) {
  const rows = await all("ai_requests", userId, {}, "created_at");
  return rows.slice(0, limit);
}
