import "server-only";

import { getDb, newId, nowISO, withTransaction } from "./client";
import type { TxType } from "@/types/domain";

/* ----------------------------------------------------------- category rules */

export interface CategoryRule {
  id: string;
  userId: string;
  name: string;
  matchType: "contains" | "exact" | "prefix";
  pattern: string;
  categoryId: string;
  priority: number;
  isActive: boolean;
  source: "manual" | "user_correction";
}

export interface NewCategoryRule {
  userId: string;
  name: string;
  matchType: "contains" | "exact" | "prefix";
  pattern: string;
  categoryId: string;
  priority: number;
  source: "manual" | "user_correction";
}

export function listCategoryRules(userId: string): CategoryRule[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM category_rules WHERE user_id = ? ORDER BY priority ASC, created_at ASC",
    )
    .all(userId) as Array<Record<string, any>>;
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    name: r.name,
    matchType: r.match_type,
    pattern: r.pattern,
    categoryId: r.category_id,
    priority: r.priority,
    isActive: !!r.is_active,
    source: r.source,
  }));
}

export function createCategoryRule(input: NewCategoryRule): CategoryRule {
  const ts = nowISO();
  getDb()
    .prepare(
      `INSERT INTO category_rules
        (id,user_id,name,match_type,pattern,category_id,priority,is_active,source,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,1,?,?,?)`,
    )
    .run(
      newId("rule_"),
      input.userId,
      input.name,
      input.matchType,
      input.pattern,
      input.categoryId,
      input.priority,
      input.source,
      ts,
      ts,
    );
  return listCategoryRules(input.userId)[0];
}

export function setCategoryRuleActive(
  userId: string,
  id: string,
  isActive: boolean,
): void {
  getDb()
    .prepare(
      "UPDATE category_rules SET is_active = ?, updated_at = ? WHERE id = ? AND user_id = ?",
    )
    .run(isActive ? 1 : 0, nowISO(), id, userId);
}

export function deleteCategoryRule(userId: string, id: string): void {
  getDb()
    .prepare("DELETE FROM category_rules WHERE id = ? AND user_id = ?")
    .run(id, userId);
}

/* ------------------------------------------------------------------ imports */

export interface ImportBatch {
  id: string;
  userId: string;
  filename: string;
  source: "csv" | "provider";
  status: "preview" | "completed" | "failed" | "revoked";
  totalRows: number;
  importedRows: number;
  skippedRows: number;
  errorRows: number;
  errorsJson: string | null;
  consentAt: string;
  createdAt: string;
}

export interface ImportRowRecord {
  rowNumber: number;
  reason: string;
  raw: string;
}

export function createImportBatch(input: {
  userId: string;
  filename: string;
  source: "csv" | "provider";
  totalRows: number;
  skippedRows: number;
  errorRows: number;
  skipped: ImportRowRecord[];
}): ImportBatch {
  return withTransaction(() => {
    const id = newId("imp_");
    const ts = nowISO();
    const errors = input.skipped.map((s) => ({
      row: s.rowNumber,
      reason: s.reason,
      raw: s.raw.slice(0, 200),
    }));
    getDb()
      .prepare(
        `INSERT INTO import_batches
          (id,user_id,filename,source,status,total_rows,imported_rows,skipped_rows,error_rows,errors_json,consent_at,created_at,updated_at)
         VALUES (?,?,?,?,'preview',?,0,?,?,?,?,?,?)`,
      )
      .run(
        id,
        input.userId,
        input.filename,
        input.source,
        input.totalRows,
        input.skippedRows,
        input.errorRows,
        JSON.stringify(errors),
        ts,
        ts,
        ts,
      );
    const insertRow = getDb().prepare(
      `INSERT INTO import_rows (id,batch_id,user_id,row_number,reason,raw,created_at)
       VALUES (?,?,?,?,?,?,?)`,
    );
    for (const s of input.skipped) {
      insertRow.run(
        newId("impr_"),
        id,
        input.userId,
        s.rowNumber,
        s.reason,
        s.raw.slice(0, 500),
        ts,
      );
    }
    return getImportBatch(input.userId, id)!;
  });
}

export function completeImportBatch(
  userId: string,
  id: string,
  importedRows: number,
  skippedRows: number,
  errorRows: number,
): void {
  getDb()
    .prepare(
      `UPDATE import_batches SET status='completed', imported_rows=?, skipped_rows=?,
       error_rows=?, updated_at=? WHERE id=? AND user_id=?`,
    )
    .run(importedRows, skippedRows, errorRows, nowISO(), id, userId);
}

export function revokeImportBatch(userId: string, id: string): void {
  getDb()
    .prepare(
      "UPDATE import_batches SET status='revoked', updated_at=? WHERE id=? AND user_id=?",
    )
    .run(nowISO(), id, userId);
}

export function getImportBatch(userId: string, id: string): ImportBatch | null {
  const r = getDb()
    .prepare("SELECT * FROM import_batches WHERE id = ? AND user_id = ?")
    .get(id, userId) as Record<string, any> | undefined;
  if (!r) return null;
  return {
    id: r.id,
    userId: r.user_id,
    filename: r.filename,
    source: r.source,
    status: r.status,
    totalRows: r.total_rows,
    importedRows: r.imported_rows,
    skippedRows: r.skipped_rows,
    errorRows: r.error_rows,
    errorsJson: r.errors_json,
    consentAt: r.consent_at,
    createdAt: r.created_at,
  };
}

export function listImportBatches(userId: string): ImportBatch[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM import_batches WHERE user_id = ? ORDER BY created_at DESC LIMIT 50",
    )
    .all(userId) as Array<Record<string, any>>;
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    filename: r.filename,
    source: r.source,
    status: r.status,
    totalRows: r.total_rows,
    importedRows: r.imported_rows,
    skippedRows: r.skipped_rows,
    errorRows: r.error_rows,
    errorsJson: r.errors_json,
    consentAt: r.consent_at,
    createdAt: r.created_at,
  }));
}

export function listImportRows(userId: string, batchId: string): ImportRowRecord[] {
  const rows = getDb()
    .prepare(
      "SELECT row_number,reason,raw FROM import_rows WHERE user_id = ? AND batch_id = ? ORDER BY row_number",
    )
    .all(userId, batchId) as Array<Record<string, any>>;
  return rows.map((r) => ({
    rowNumber: r.row_number,
    reason: r.reason,
    raw: r.raw,
  }));
}

/* ---------------------------------------------------------------- recurring */

export type Frequency = "daily" | "weekly" | "monthly" | "yearly";

export interface RecurringTransaction {
  id: string;
  userId: string;
  accountId: string;
  categoryId: string | null;
  type: TxType;
  amount: number;
  description: string;
  frequency: Frequency;
  startDate: string;
  endDate: string | null;
  nextRunDate: string;
  isPaused: boolean;
  isCancelled: boolean;
}

export interface NewRecurring {
  userId: string;
  accountId: string;
  categoryId: string | null;
  type: TxType;
  amount: number;
  description: string;
  frequency: Frequency;
  startDate: string;
  endDate: string | null;
  nextRunDate: string;
}

function mapRecurring(r: Record<string, any>): RecurringTransaction {
  return {
    id: r.id,
    userId: r.user_id,
    accountId: r.account_id,
    categoryId: r.category_id,
    type: r.type,
    amount: r.amount,
    description: r.description,
    frequency: r.frequency,
    startDate: r.start_date,
    endDate: r.end_date,
    nextRunDate: r.next_run_date,
    isPaused: !!r.is_paused,
    isCancelled: !!r.is_cancelled,
  };
}

export function createRecurring(input: NewRecurring): RecurringTransaction {
  const ts = nowISO();
  getDb()
    .prepare(
      `INSERT INTO recurring_transactions
        (id,user_id,account_id,category_id,type,amount,description,frequency,
         start_date,end_date,next_run_date,is_paused,is_cancelled,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,0,0,?,?)`,
    )
    .run(
      newId("rct_"),
      input.userId,
      input.accountId,
      input.categoryId,
      input.type,
      input.amount,
      input.description,
      input.frequency,
      input.startDate,
      input.endDate,
      input.nextRunDate,
      ts,
      ts,
    );
  return listRecurring(input.userId).find(
    (r) => r.description === input.description && r.nextRunDate === input.nextRunDate,
  )!;
}

export function listRecurring(userId: string): RecurringTransaction[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM recurring_transactions WHERE user_id = ? ORDER BY next_run_date ASC",
    )
    .all(userId) as Array<Record<string, any>>;
  return rows.map(mapRecurring);
}

export function getRecurring(userId: string, id: string): RecurringTransaction | null {
  const r = getDb()
    .prepare("SELECT * FROM recurring_transactions WHERE id = ? AND user_id = ?")
    .get(id, userId) as Record<string, any> | undefined;
  return r ? mapRecurring(r) : null;
}

export function updateRecurring(
  userId: string,
  id: string,
  patch: Partial<{
    accountId: string;
    categoryId: string | null;
    amount: number;
    description: string;
    frequency: Frequency;
    endDate: string | null;
    nextRunDate: string;
  }>,
): void {
  const fields: string[] = [];
  const values: unknown[] = [];
  const map: Record<string, string> = {
    accountId: "account_id",
    categoryId: "category_id",
    amount: "amount",
    description: "description",
    frequency: "frequency",
    endDate: "end_date",
    nextRunDate: "next_run_date",
  };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    fields.push(`${map[key]} = ?`);
    values.push(value);
  }
  if (fields.length === 0) return;
  fields.push("updated_at = ?");
  values.push(nowISO(), id, userId);
  getDb()
    .prepare(`UPDATE recurring_transactions SET ${fields.join(", ")} WHERE id = ? AND user_id = ?`)
    .run(...values);
}

export function setRecurringFlag(
  userId: string,
  id: string,
  flag: "is_paused" | "is_cancelled",
  value: boolean,
): void {
  getDb()
    .prepare(
      `UPDATE recurring_transactions SET ${flag} = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
    )
    .run(value ? 1 : 0, nowISO(), id, userId);
}

export interface ExecutionLog {
  id: string;
  recurringId: string;
  userId: string;
  scheduledFor: string;
  transactionId: string | null;
  status: "executed" | "skipped" | "failed";
  idempotencyKey: string;
  createdAt: string;
}

export function recordExecution(input: {
  recurringId: string;
  userId: string;
  scheduledFor: string;
  transactionId: string | null;
  status: "executed" | "skipped" | "failed";
  idempotencyKey: string;
}): ExecutionLog {
  const id = newId("rex_");
  getDb()
    .prepare(
      `INSERT INTO recurring_execution_logs
        (id,recurring_id,user_id,scheduled_for,transaction_id,status,idempotency_key,created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
    )
    .run(
      id,
      input.recurringId,
      input.userId,
      input.scheduledFor,
      input.transactionId,
      input.status,
      input.idempotencyKey,
      nowISO(),
    );
  return {
    id,
    recurringId: input.recurringId,
    userId: input.userId,
    scheduledFor: input.scheduledFor,
    transactionId: input.transactionId,
    status: input.status,
    idempotencyKey: input.idempotencyKey,
    createdAt: nowISO(),
  };
}

export function hasExecution(
  userId: string,
  recurringId: string,
  scheduledFor: string,
): boolean {
  return !!getDb()
    .prepare(
      `SELECT 1 FROM recurring_execution_logs
       WHERE user_id = ? AND recurring_id = ? AND scheduled_for = ? AND status = 'executed'`,
    )
    .get(userId, recurringId, scheduledFor);
}

export function listExecutionLogs(userId: string): ExecutionLog[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM recurring_execution_logs WHERE user_id = ? ORDER BY scheduled_for DESC LIMIT 100",
    )
    .all(userId) as Array<Record<string, any>>;
  return rows.map((r) => ({
    id: r.id,
    recurringId: r.recurring_id,
    userId: r.user_id,
    scheduledFor: r.scheduled_for,
    transactionId: r.transaction_id,
    status: r.status,
    idempotencyKey: r.idempotency_key,
    createdAt: r.created_at,
  }));
}
