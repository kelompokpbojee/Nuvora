import "server-only";

import { getDb, newId, nowISO, withTransaction } from "./client";

/* ---------------------------------------------------------- savings goals */

export interface SavingsGoal {
  id: string;
  userId: string;
  name: string;
  targetAmount: number;
  targetDate: string | null;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavingsContribution {
  id: string;
  goalId: string;
  userId: string;
  amount: number;
  note: string | null;
  kind: "tracked" | "verified_transfer";
  createdAt: string;
}

function mapGoal(r: Record<string, any>): SavingsGoal {
  return {
    id: r.id, userId: r.user_id, name: r.name,
    targetAmount: r.target_amount, targetDate: r.target_date,
    isArchived: !!r.is_archived, createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

export function listSavingsGoals(userId: string): SavingsGoal[] {
  const rows = getDb()
    .prepare("SELECT * FROM savings_goals WHERE user_id = ? AND is_archived = 0 ORDER BY created_at DESC")
    .all(userId) as Array<Record<string, any>>;
  return rows.map(mapGoal);
}

export function getSavingsGoal(userId: string, id: string): SavingsGoal | null {
  const r = getDb()
    .prepare("SELECT * FROM savings_goals WHERE id = ? AND user_id = ?")
    .get(id, userId) as Record<string, any> | undefined;
  return r ? mapGoal(r) : null;
}

export function createSavingsGoal(input: {
  userId: string; name: string; targetAmount: number; targetDate: string | null;
}): SavingsGoal {
  const ts = nowISO();
  getDb()
    .prepare(
      `INSERT INTO savings_goals (id,user_id,name,target_amount,target_date,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?)`,
    )
    .run(newId("goal_"), input.userId, input.name, input.targetAmount, input.targetDate, ts, ts);
  return listSavingsGoals(input.userId)[0];
}

export function updateSavingsGoal(
  userId: string,
  id: string,
  patch: { name: string; targetAmount: number; targetDate: string | null },
): void {
  getDb()
    .prepare(
      `UPDATE savings_goals SET name=?, target_amount=?, target_date=?, updated_at=?
       WHERE id=? AND user_id=?`,
    )
    .run(patch.name, patch.targetAmount, patch.targetDate, nowISO(), id, userId);
}

export function archiveSavingsGoal(userId: string, id: string): void {
  getDb()
    .prepare("UPDATE savings_goals SET is_archived = 1, updated_at = ? WHERE id = ? AND user_id = ?")
    .run(nowISO(), id, userId);
}

export function addSavingsContribution(input: {
  userId: string; goalId: string; amount: number; note: string | null;
  kind: "tracked" | "verified_transfer";
}): SavingsContribution {
  return withTransaction(() => {
    const id = newId("con_");
    getDb()
      .prepare(
        `INSERT INTO savings_contributions (id,goal_id,user_id,amount,note,kind,created_at)
         VALUES (?,?,?,?,?,?,?)`,
      )
      .run(id, input.goalId, input.userId, input.amount, input.note, input.kind, nowISO());
    return listSavingsContributions(input.userId, input.goalId).find((c) => c.id === id)!;
  });
}

export function listSavingsContributions(
  userId: string,
  goalId?: string,
): SavingsContribution[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM savings_contributions WHERE user_id = ?
       ${goalId ? "AND goal_id = ?" : ""} ORDER BY created_at DESC`,
    )
    .all(...(goalId ? [userId, goalId] : [userId])) as Array<Record<string, any>>;
  return rows.map((r) => ({
    id: r.id, goalId: r.goal_id, userId: r.user_id, amount: r.amount,
    note: r.note, kind: r.kind, createdAt: r.created_at,
  }));
}

/* ---------------------------------------------------- notification prefs */

export interface NotificationPreferences {
  budgetAlerts: boolean;
  billReminders: boolean;
  weeklySummary: boolean;
  unusualExpense: boolean;
  savingReminder: boolean;
  syncStatus: boolean;
  frequency: string;
  quietStart: string | null;
  quietEnd: string | null;
}

export function getNotificationPreferences(userId: string): NotificationPreferences {
  const r = getDb()
    .prepare("SELECT * FROM notification_preferences WHERE user_id = ?")
    .get(userId) as Record<string, any> | undefined;
  return {
    budgetAlerts: r?.budget_alerts !== 0,
    billReminders: r?.bill_reminders !== 0,
    weeklySummary: r?.weekly_summary !== 0,
    unusualExpense: r?.unusual_expense !== 0,
    savingReminder: r?.saving_reminder !== 0,
    syncStatus: r?.sync_status !== 0,
    frequency: r?.frequency ?? "harian",
    quietStart: r?.quiet_start ?? null,
    quietEnd: r?.quiet_end ?? null,
  };
}

export function updateNotificationPreferences(
  userId: string,
  patch: Partial<NotificationPreferences>,
): void {
  const map: Record<string, string> = {
    budgetAlerts: "budget_alerts", billReminders: "bill_reminders",
    weeklySummary: "weekly_summary", unusualExpense: "unusual_expense",
    savingReminder: "saving_reminder", syncStatus: "sync_status",
    frequency: "frequency", quietStart: "quiet_start", quietEnd: "quiet_end",
  };
  const fields: string[] = [];
  const values: unknown[] = [];
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    fields.push(`${map[key]} = ?`);
    values.push(typeof value === "boolean" ? (value ? 1 : 0) : value);
  }
  if (fields.length === 0) return;
  fields.push("updated_at = ?");
  values.push(nowISO(), userId);
  getDb()
    .prepare(`UPDATE notification_preferences SET ${fields.join(", ")} WHERE user_id = ?`)
    .run(...values);
}

/** Returns null when the same dedupe key already exists. */
export function insertNotification(input: {
  userId: string; kind: string; title: string; body: string; dedupeKey: string;
}): { id: string } | null {
  try {
    const id = newId("notif_");
    getDb()
      .prepare(
        `INSERT INTO notification_logs (id,user_id,kind,title,body,dedupe_key,created_at)
         VALUES (?,?,?,?,?,?,?)`,
      )
      .run(id, input.userId, input.kind, input.title, input.body, input.dedupeKey, nowISO());
    return { id };
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------- AI */

export interface AiUsage {
  userId: string;
  period: string;
  requests: number;
  tokensIn: number;
  tokensOut: number;
  costEstimate: number;
}

export function getAiUsage(userId: string, period: string): AiUsage | null {
  const r = getDb()
    .prepare("SELECT * FROM ai_usage WHERE user_id = ? AND period = ?")
    .get(userId, period) as Record<string, any> | undefined;
  if (!r) return null;
  return {
    userId: r.user_id, period: r.period, requests: r.requests,
    tokensIn: r.tokens_in, tokensOut: r.tokens_out, costEstimate: r.cost_estimate,
  };
}

export function recordAiUsage(input: {
  userId: string; period: string; tokensIn: number; tokensOut: number; costEstimate: number;
}): void {
  const ts = nowISO();
  getDb()
    .prepare(
      `INSERT INTO ai_usage (user_id,period,requests,tokens_in,tokens_out,cost_estimate,created_at,updated_at)
       VALUES (?,?,1,?,?,?,?,?)
       ON CONFLICT(user_id,period) DO UPDATE SET
         requests = requests + 1,
         tokens_in = tokens_in + excluded.tokens_in,
         tokens_out = tokens_out + excluded.tokens_out,
         cost_estimate = cost_estimate + excluded.cost_estimate,
         updated_at = excluded.updated_at`,
    )
    .run(
      input.userId, input.period, input.tokensIn, input.tokensOut,
      input.costEstimate, ts, ts,
    );
}

export function saveAiRequest(input: {
  userId: string; question: string; answer: string; basis: string;
}): void {
  getDb()
    .prepare(
      "INSERT INTO ai_requests (id,user_id,question,answer,basis,created_at) VALUES (?,?,?,?,?,?)",
    )
    .run(newId("aireq_"), input.userId, input.question.slice(0, 500), input.answer.slice(0, 4000), input.basis.slice(0, 1000), nowISO());
}

export function listAiRequests(userId: string, limit = 20) {
  return getDb()
    .prepare("SELECT * FROM ai_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT ?")
    .all(userId, limit) as Array<Record<string, any>>;
}
