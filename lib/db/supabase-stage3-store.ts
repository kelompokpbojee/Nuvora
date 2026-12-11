import "server-only";

import { getSupabaseUserClient } from "./supabase/client";
import { newId, nowISO } from "./client";
import type {
  CategoryRule, ImportBatch, ImportRowRecord, NewCategoryRule, NewRecurring,
  RecurringTransaction, ExecutionLog, Frequency,
} from "./sqlite-stage3-store";
import type { TxType } from "@/types/domain";

type Row = Record<string, any>;

async function all(table: string, userId: string, options: {
  order?: string; ascending?: boolean; limit?: number; filters?: Record<string, unknown>;
} = {}): Promise<Row[]> {
  const supabase = await getSupabaseUserClient();
  let q = supabase.from(table).select("*").eq("user_id", userId);
  for (const [k, v] of Object.entries(options.filters ?? {})) {
    if (v !== undefined && v !== null) q = q.eq(k, v);
  }
  if (options.order) q = q.order(options.order, { ascending: options.ascending ?? false });
  if (options.limit) q = q.limit(options.limit);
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

async function patchRow(table: string, userId: string, id: string, values: Row): Promise<void> {
  const supabase = await getSupabaseUserClient();
  const { error } = await supabase.from(table).update(values).eq("user_id", userId).eq("id", id);
  if (error) throw new Error(error.message);
}

/* ----------------------------------------------------------- category rules */

const mapRule = (r: Row): CategoryRule => ({
  id: r.id, userId: r.user_id, name: r.name, matchType: r.match_type,
  pattern: r.pattern, categoryId: r.category_id, priority: r.priority,
  isActive: !!r.is_active, source: r.source,
});

export async function listCategoryRules(userId: string): Promise<CategoryRule[]> {
  const rows = await all("category_rules", userId, { order: "priority", ascending: true });
  return rows.map(mapRule);
}

export async function createCategoryRule(input: NewCategoryRule): Promise<CategoryRule> {
  const row = await insert("category_rules", {
    id: newId(), user_id: input.userId, name: input.name, match_type: input.matchType,
    pattern: input.pattern, category_id: input.categoryId, priority: input.priority,
    is_active: true, source: input.source, created_at: nowISO(), updated_at: nowISO(),
  });
  return mapRule(row);
}

export async function setCategoryRuleActive(
  userId: string, id: string, isActive: boolean,
): Promise<void> {
  await patchRow("category_rules", userId, id, { is_active: isActive, updated_at: nowISO() });
}

export async function deleteCategoryRule(userId: string, id: string): Promise<void> {
  const supabase = await getSupabaseUserClient();
  const { error } = await supabase.from("category_rules").delete().eq("user_id", userId).eq("id", id);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ imports */

const mapBatch = (r: Row): ImportBatch => ({
  id: r.id, userId: r.user_id, filename: r.filename, source: r.source, status: r.status,
  totalRows: r.total_rows, importedRows: r.imported_rows, skippedRows: r.skipped_rows,
  errorRows: r.error_rows, errorsJson: r.errors_json ? JSON.stringify(r.errors_json) : null,
  consentAt: r.consent_at, createdAt: r.created_at,
});

export async function createImportBatch(input: {
  userId: string; filename: string; source: "csv" | "provider"; totalRows: number;
  skippedRows: number; errorRows: number; skipped: ImportRowRecord[];
}): Promise<ImportBatch> {
  const ts = nowISO();
  const row = await insert("import_batches", {
    id: newId(), user_id: input.userId, filename: input.filename, source: input.source,
    status: "preview", total_rows: input.totalRows, imported_rows: 0,
    skipped_rows: input.skippedRows, error_rows: input.errorRows,
    errors_json: input.skipped.map((s) => ({ row: s.rowNumber, reason: s.reason, raw: s.raw.slice(0, 200) })),
    consent_at: ts, created_at: ts, updated_at: ts,
  });
  const supabase = await getSupabaseUserClient();
  if (input.skipped.length > 0) {
    const { error } = await supabase.from("import_rows").insert(
      input.skipped.map((s) => ({
        id: newId(), batch_id: row.id, user_id: input.userId, row_number: s.rowNumber,
        reason: s.reason, raw: s.raw.slice(0, 500), created_at: ts,
      })),
    );
    if (error) throw new Error(error.message);
  }
  return mapBatch(row);
}

export async function completeImportBatch(
  userId: string, id: string, importedRows: number, skippedRows: number, errorRows: number,
): Promise<void> {
  await patchRow("import_batches", userId, id, {
    status: "completed", imported_rows: importedRows, skipped_rows: skippedRows,
    error_rows: errorRows, updated_at: nowISO(),
  });
}

export async function revokeImportBatch(userId: string, id: string): Promise<void> {
  await patchRow("import_batches", userId, id, { status: "revoked", updated_at: nowISO() });
}

export async function getImportBatch(userId: string, id: string): Promise<ImportBatch | null> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.from("import_batches").select("*")
    .eq("user_id", userId).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapBatch(data as Row) : null;
}

export async function listImportBatches(userId: string): Promise<ImportBatch[]> {
  const rows = await all("import_batches", userId, {
    order: "created_at", ascending: false, limit: 50,
  });
  return rows.map(mapBatch);
}

export async function listImportRows(userId: string, batchId: string): Promise<ImportRowRecord[]> {
  const rows = await all("import_rows", userId, {
    order: "row_number", ascending: true, filters: { batch_id: batchId },
  });
  return rows.map((r) => ({ rowNumber: r.row_number, reason: r.reason, raw: r.raw }));
}

/* ---------------------------------------------------------------- recurring */

const mapRecurring = (r: Row): RecurringTransaction => ({
  id: r.id, userId: r.user_id, accountId: r.account_id, categoryId: r.category_id,
  type: r.type, amount: Number(r.amount), description: r.description, frequency: r.frequency,
  startDate: r.start_date, endDate: r.end_date, nextRunDate: r.next_run_date,
  isPaused: !!r.is_paused, isCancelled: !!r.is_cancelled,
});

export async function createRecurring(input: NewRecurring): Promise<RecurringTransaction> {
  const row = await insert("recurring_transactions", {
    id: newId(), user_id: input.userId, account_id: input.accountId,
    category_id: input.categoryId, type: input.type, amount: input.amount,
    description: input.description, frequency: input.frequency,
    start_date: input.startDate, end_date: input.endDate, next_run_date: input.nextRunDate,
    is_paused: false, is_cancelled: false, created_at: nowISO(), updated_at: nowISO(),
  });
  return mapRecurring(row);
}

export async function listRecurring(userId: string): Promise<RecurringTransaction[]> {
  const rows = await all("recurring_transactions", userId, { order: "next_run_date" });
  return rows.map(mapRecurring);
}

export async function getRecurring(userId: string, id: string): Promise<RecurringTransaction | null> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.from("recurring_transactions").select("*")
    .eq("user_id", userId).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapRecurring(data as Row) : null;
}

export async function updateRecurring(
  userId: string, id: string,
  patch: Partial<{
    accountId: string; categoryId: string | null; amount: number; description: string;
    frequency: Frequency; endDate: string | null; nextRunDate: string;
  }>,
): Promise<void> {
  const map: Record<string, string> = {
    accountId: "account_id", categoryId: "category_id", amount: "amount",
    description: "description", frequency: "frequency", endDate: "end_date",
    nextRunDate: "next_run_date",
  };
  const values: Row = { updated_at: nowISO() };
  for (const [k, v] of Object.entries(patch)) {
    if (v !== undefined) values[map[k]] = v;
  }
  await patchRow("recurring_transactions", userId, id, values);
}

export async function setRecurringFlag(
  userId: string, id: string, flag: "is_paused" | "is_cancelled", value: boolean,
): Promise<void> {
  await patchRow("recurring_transactions", userId, id, { [flag]: value, updated_at: nowISO() });
}

const mapLog = (r: Row): ExecutionLog => ({
  id: r.id, recurringId: r.recurring_id, userId: r.user_id, scheduledFor: r.scheduled_for,
  transactionId: r.transaction_id, status: r.status, idempotencyKey: r.idempotency_key,
  createdAt: r.created_at,
});

export async function recordExecution(input: {
  recurringId: string; userId: string; scheduledFor: string;
  transactionId: string | null; status: "executed" | "skipped" | "failed";
  idempotencyKey: string;
}): Promise<ExecutionLog> {
  const row = await insert("recurring_execution_logs", {
    id: newId(), recurring_id: input.recurringId, user_id: input.userId,
    scheduled_for: input.scheduledFor, transaction_id: input.transactionId,
    status: input.status, idempotency_key: input.idempotencyKey, created_at: nowISO(),
  });
  return mapLog(row);
}

export async function hasExecution(
  userId: string, recurringId: string, scheduledFor: string,
): Promise<boolean> {
  const rows = await all("recurring_execution_logs", userId, {
    filters: { recurring_id: recurringId, scheduled_for: scheduledFor, status: "executed" },
    limit: 1,
  });
  return rows.length > 0;
}

export async function listExecutionLogs(userId: string): Promise<ExecutionLog[]> {
  const rows = await all("recurring_execution_logs", userId, {
    order: "scheduled_for", ascending: false, limit: 100,
  });
  return rows.map(mapLog);
}
