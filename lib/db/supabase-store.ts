import "server-only";

import { getSupabaseUserClient } from "./supabase/client";
import { newId, nowISO } from "./client";
import type {
  Account,
  AuditEntry,
  Budget,
  Category,
  Reconciliation,
  Refund,
  Transaction,
  Transfer,
} from "@/types/domain";
import type { TxFilters, NewTransaction } from "./sqlite-store";

export { SYSTEM_CATEGORIES } from "./sqlite-store";

/**
 * Supabase/PostgreSQL implementation of the repository.
 *
 * All queries run through the user-scoped client, so RLS enforces ownership
 * at the database layer. Atomic financial operations use SECURITY DEFINER
 * RPC functions defined in supabase/migration.sql.
 */

type Row = Record<string, any>;

function unwrap<T>(data: T | null, error: { message: string } | null): T {
  if (error) throw new Error(error.message);
  if (data === null) throw new Error("Data tidak ditemukan.");
  return data;
}

async function all(
  table: string,
  userId: string,
  options: {
    order?: string;
    ascending?: boolean;
    limit?: number;
    filters?: Record<string, unknown>;
  } = {},
): Promise<Row[]> {
  const supabase = await getSupabaseUserClient();
  let query = supabase.from(table).select("*").eq("user_id", userId);
  for (const [key, value] of Object.entries(options.filters ?? {})) {
    if (value !== undefined && value !== null) query = query.eq(key, value);
  }
  if (options.order) {
    query = query.order(options.order, { ascending: options.ascending ?? false });
  }
  if (options.limit) query = query.limit(options.limit);
  const { data, error } = await query;
  return unwrap(data ?? [], error) as Row[];
}

async function one(table: string, userId: string, id: string): Promise<Row | null> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase
    .from(table)
    .select("*")
    .eq("user_id", userId)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as Row | null) ?? null;
}

async function insert(table: string, values: Row): Promise<Row> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.from(table).insert(values).select().single();
  return unwrap(data as Row | null, error);
}

async function patch(
  table: string,
  userId: string,
  id: string,
  values: Row,
): Promise<Row> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase
    .from(table)
    .update(values)
    .eq("user_id", userId)
    .eq("id", id)
    .select()
    .single();
  return unwrap(data as Row | null, error);
}

/* --------------------------------------------------------------- mappers */

const mapCategory = (r: Row): Category => ({
  id: r.id, userId: r.user_id, name: r.name, kind: r.kind, icon: r.icon,
  color: r.color, isSystem: !!r.is_system, isArchived: !!r.is_archived,
});

const mapAccount = (r: Row): Account => ({
  id: r.id, userId: r.user_id, name: r.name, type: r.type,
  openingBalance: Number(r.opening_balance), currency: r.currency,
  institution: r.institution, note: r.note, isArchived: !!r.is_archived,
  balanceSource: r.balance_source, verifiedAt: r.verified_at,
  createdAt: r.created_at, updatedAt: r.updated_at,
});

const mapTransaction = (r: Row): Transaction => ({
  id: r.id, userId: r.user_id, accountId: r.account_id, categoryId: r.category_id,
  type: r.type, amount: Number(r.amount), description: r.description,
  paymentMethod: r.payment_method, note: r.note, occurredAt: r.occurred_at,
  timezone: r.timezone ?? "Asia/Jakarta", status: r.status,
  isInternalTransfer: !!r.is_internal_transfer, transferId: r.transfer_id,
  receiptFileId: r.receipt_file_id, version: r.version ?? 1,
  createdAt: r.created_at, updatedAt: r.updated_at,
});

const mapTransfer = (r: Row): Transfer => ({
  id: r.id, userId: r.user_id, fromAccountId: r.from_account_id,
  toAccountId: r.to_account_id, amount: Number(r.amount),
  description: r.description, occurredAt: r.occurred_at, status: r.status,
  createdAt: r.created_at, updatedAt: r.updated_at,
});

const mapRefund = (r: Row): Refund => ({
  id: r.id, userId: r.user_id, originalTxId: r.original_tx_id,
  amount: Number(r.amount), reason: r.reason, reference: r.reference,
  source: r.source, occurredAt: r.occurred_at, createdAt: r.created_at,
});

const mapBudget = (r: Row): Budget => ({
  id: r.id, userId: r.user_id, name: r.name, amount: Number(r.amount),
  period: r.period, startDate: r.start_date, endDate: r.end_date,
  categoryId: r.category_id, alert50: !!r.alert_50, alert80: !!r.alert_80,
  alert100: !!r.alert_100, isArchived: !!r.is_archived,
});

const mapReconciliation = (r: Row): Reconciliation => ({
  id: r.id, userId: r.user_id, accountId: r.account_id,
  recordedBalance: Number(r.recorded_balance),
  externalBalance: Number(r.external_balance), difference: Number(r.difference),
  note: r.note, status: r.status, confirmedAt: r.confirmed_at, createdAt: r.created_at,
});

const mapAudit = (r: Row): AuditEntry => ({
  id: r.id, userId: r.user_id, entityType: r.entity_type, entityId: r.entity_id,
  action: r.action, summary: r.summary, metadata: r.metadata,
  actor: r.actor, createdAt: r.created_at,
});

/* ------------------------------------------------- auth (Supabase Auth) */

export async function createUser(): Promise<never> {
  throw new Error("Supabase: pembuatan user dilakukan oleh Supabase Auth (signUp).");
}
export async function getUserByEmail(): Promise<never> {
  throw new Error("Supabase: gunakan supabase.auth.getUser().");
}
export async function getUserById(): Promise<never> {
  throw new Error("Supabase: gunakan supabase.auth.getUser().");
}
export async function updateUserPassword(): Promise<never> {
  throw new Error("Supabase: gunakan supabase.auth.updateUser().");
}

export async function createSession(): Promise<void> {
  // Supabase Auth mengelola session cookie melalui @supabase/ssr.
}
export async function getSessionByTokenHash(): Promise<null> {
  return null;
}
export async function touchSession(): Promise<void> {}
export async function revokeSession(): Promise<void> {}
export async function revokeAllSessions(userId: string): Promise<void> {
  const supabase = await getSupabaseUserClient();
  await supabase.auth.signOut();
  void userId;
}
export async function listSessions(): Promise<[]> {
  return [];
}

/* -------------------------------------------------------------- profile */

export async function getProfile(userId: string) {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name,financial_goal,onboarded,balance_hidden")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return {
    displayName: data?.display_name ?? null,
    financialGoal: data?.financial_goal ?? null,
    onboarded: !!data?.onboarded,
    balanceHidden: !!data?.balance_hidden,
  };
}

export async function completeOnboarding(userId: string, goal: string | null): Promise<void> {
  const supabase = await getSupabaseUserClient();
  const { error } = await supabase
    .from("profiles")
    .update({ onboarded: true, financial_goal: goal, updated_at: nowISO() })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function updateProfile(
  userId: string,
  patch: { displayName?: string; financialGoal?: string | null },
): Promise<void> {
  const values: Row = { updated_at: nowISO() };
  if (patch.displayName !== undefined) values.display_name = patch.displayName;
  if (patch.financialGoal !== undefined) values.financial_goal = patch.financialGoal;
  const supabase = await getSupabaseUserClient();
  const { error } = await supabase.from("profiles").update(values).eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function setBalanceHidden(userId: string, hidden: boolean): Promise<void> {
  const supabase = await getSupabaseUserClient();
  const { error } = await supabase
    .from("profiles")
    .update({ balance_hidden: hidden, updated_at: nowISO() })
    .eq("user_id", userId);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------ categories */

export async function seedSystemCategories(userId: string): Promise<void> {
  const { SYSTEM_CATEGORIES } = await import("./sqlite-store");
  const supabase = await getSupabaseUserClient();
  const ts = nowISO();
  await supabase.from("categories").insert(
    SYSTEM_CATEGORIES.map((c) => ({
      id: newId(), user_id: userId, name: c.name, kind: c.kind,
      icon: c.icon, color: c.color, is_system: true,
      created_at: ts, updated_at: ts,
    })),
  );
}

export async function listCategories(userId: string): Promise<Category[]> {
  const rows = await all("categories", userId, {
    order: "name",
    ascending: true,
    filters: { is_archived: false },
  });
  return rows.map(mapCategory);
}

export async function getCategory(userId: string, id: string): Promise<Category | null> {
  const row = await one("categories", userId, id);
  return row ? mapCategory(row) : null;
}

/* -------------------------------------------------------------- accounts */

export async function listAccounts(userId: string): Promise<Account[]> {
  const rows = await all("accounts", userId, {
    order: "created_at", ascending: true, filters: { is_archived: false },
  });
  return rows.map(mapAccount);
}

export async function listArchivedAccounts(userId: string): Promise<Account[]> {
  const rows = await all("accounts", userId, { filters: { is_archived: true }, order: "updated_at" });
  return rows.map(mapAccount);
}

export async function getAccount(userId: string, id: string): Promise<Account | null> {
  const row = await one("accounts", userId, id);
  return row ? mapAccount(row) : null;
}

export async function createAccount(input: {
  userId: string; name: string; type: Account["type"]; openingBalance: number;
  institution: string | null; note: string | null;
}): Promise<Account> {
  const ts = nowISO();
  const row = await insert("accounts", {
    id: newId(), user_id: input.userId, name: input.name, type: input.type,
    opening_balance: input.openingBalance, institution: input.institution,
    note: input.note, created_at: ts, updated_at: ts,
  });
  await appendAudit({
    userId: input.userId, entityType: "account", entityId: row.id,
    action: "created", summary: `Akun "${input.name}" dibuat`,
  });
  return mapAccount(row);
}

export async function updateAccount(
  userId: string,
  id: string,
  patch: { name: string; type: Account["type"]; institution: string | null; note: string | null },
): Promise<Account | null> {
  const row = await patchRow("accounts", userId, id, {
    name: patch.name, type: patch.type, institution: patch.institution,
    note: patch.note, updated_at: nowISO(),
  });
  await appendAudit({
    userId, entityType: "account", entityId: id, action: "updated",
    summary: `Akun "${patch.name}" diperbarui`,
  });
  return row ? mapAccount(row) : null;
}

async function patchRow(table: string, userId: string, id: string, values: Row) {
  try {
    return await patch(table, userId, id, values);
  } catch {
    return null;
  }
}

export async function archiveAccount(userId: string, id: string): Promise<void> {
  await patch("accounts", userId, id, { is_archived: true, updated_at: nowISO() });
  await appendAudit({
    userId, entityType: "account", entityId: id, action: "archived",
    summary: "Akun diarsipkan",
  });
}

/* ---------------------------------------------------------- transactions */

export async function listTransactions(userId: string, filters: TxFilters = {}): Promise<Transaction[]> {
  const rows = await all("transactions", userId, {
    filters: {
      account_id: filters.accountId, category_id: filters.categoryId,
      type: filters.type, status: filters.status,
    },
  });
  let result = rows.map(mapTransaction);
  if (filters.fromDate) result = result.filter((t) => t.occurredAt >= filters.fromDate!);
  if (filters.toDate) result = result.filter((t) => t.occurredAt <= filters.toDate!);
  if (filters.search) {
    const needle = filters.search.toLowerCase();
    result = result.filter((t) => t.description.toLowerCase().includes(needle));
  }
  switch (filters.sort) {
    case "oldest":
      result.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
      break;
    case "amount_desc":
      result.sort((a, b) => b.amount - a.amount || b.occurredAt.localeCompare(a.occurredAt));
      break;
    case "amount_asc":
      result.sort((a, b) => a.amount - b.amount || b.occurredAt.localeCompare(a.occurredAt));
      break;
    default:
      result.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const offset = Math.max(filters.offset ?? 0, 0);
  return result.slice(offset, offset + limit);
}

export async function getTransaction(userId: string, id: string): Promise<Transaction | null> {
  const row = await one("transactions", userId, id);
  return row ? mapTransaction(row) : null;
}

export async function getTransactionByClientRequest(
  userId: string, clientRequestId: string,
): Promise<Transaction | null> {
  const rows = await all("transactions", userId, {
    filters: { client_request_id: clientRequestId }, limit: 1,
  });
  return rows[0] ? mapTransaction(rows[0]) : null;
}

export async function insertTransaction(input: NewTransaction): Promise<Transaction> {
  const ts = nowISO();
  const row = await insert("transactions", {
    id: newId(), user_id: input.userId, account_id: input.accountId,
    category_id: input.categoryId, type: input.type, amount: input.amount,
    description: input.description, payment_method: input.paymentMethod,
    note: input.note, occurred_at: input.occurredAt,
    timezone: "Asia/Jakarta", status: input.status,
    client_request_id: input.clientRequestId, created_at: ts, updated_at: ts,
  });
  await appendStatusHistory({
    transactionId: row.id, userId: input.userId, fromStatus: null,
    toStatus: input.status, reason: "Transaksi dibuat",
  });
  await appendAudit({
    userId: input.userId, entityType: "transaction", entityId: row.id,
    action: "created",
    summary: `${input.type === "income" ? "Pemasukan" : "Pengeluaran"} ${input.amount} — ${input.description}`,
  });
  return mapTransaction(row);
}

export async function updateTransaction(
  userId: string,
  id: string,
  patch: {
    accountId: string; categoryId: string | null; amount: number; description: string;
    paymentMethod: string | null; note: string | null; occurredAt: string;
    version?: number;
  },
): Promise<Transaction | null> {
  const row = await patchRow("transactions", userId, id, {
    account_id: patch.accountId, category_id: patch.categoryId, amount: patch.amount,
    description: patch.description, payment_method: patch.paymentMethod,
    note: patch.note, occurred_at: patch.occurredAt,
    version: patch.version ?? 1, updated_at: nowISO(),
  });
  await appendAudit({
    userId, entityType: "transaction", entityId: id, action: "updated",
    summary: "Transaksi diperbarui",
  });
  return row ? mapTransaction(row) : null;
}

export async function setTransactionStatus(
  userId: string, id: string, to: string, reason?: string,
): Promise<Transaction | null> {
  const current = await getTransaction(userId, id);
  if (!current) return null;
  const row = await patch("transactions", userId, id, {
    status: to, updated_at: nowISO(),
  });
  await appendStatusHistory({
    transactionId: id, userId, fromStatus: current.status,
    toStatus: to as Transaction["status"], reason: reason ?? null,
  });
  await appendAudit({
    userId, entityType: "transaction", entityId: id, action: `status:${to}`,
    summary: `Status transaksi diubah menjadi ${to}`,
  });
  return mapTransaction(row);
}

export async function appendStatusHistory(input: {
  transactionId: string; userId: string; fromStatus: string | null;
  toStatus: string; reason: string | null;
}): Promise<void> {
  await insert("transaction_status_history", {
    id: newId(), transaction_id: input.transactionId, user_id: input.userId,
    from_status: input.fromStatus, to_status: input.toStatus,
    reason: input.reason, actor: "user", created_at: nowISO(),
  });
}

export async function listStatusHistory(
  userId: string, transactionId: string,
): Promise<Array<{ fromStatus: string | null; toStatus: string; reason: string | null; createdAt: string }>> {
  const rows = await all("transaction_status_history", userId, {
    order: "created_at", ascending: true, filters: { transaction_id: transactionId },
  });
  return rows.map((r) => ({
    fromStatus: r.from_status, toStatus: r.to_status,
    reason: r.reason, createdAt: r.created_at,
  }));
}

/* ------------------------------------------------------------- transfers */

export async function createTransfer(input: {
  userId: string; fromAccountId: string; toAccountId: string; amount: number;
  description: string | null; occurredAt: string; clientRequestId: string | null;
}): Promise<Transfer> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.rpc("nuvora_create_transfer", {
    p_from: input.fromAccountId,
    p_to: input.toAccountId,
    p_amount: input.amount,
    p_description: input.description,
    p_occurred_at: input.occurredAt,
    p_client_key: input.clientRequestId,
  });
  if (error) throw new Error(error.message);
  const id = (data as { id: string }).id;
  const transfer = await getTransfer(input.userId, id);
  if (!transfer) throw new Error("Transfer berhasil dibuat tetapi gagal dibaca.");
  return transfer;
}

export async function getTransfer(userId: string, id: string): Promise<Transfer | null> {
  const row = await one("transfers", userId, id);
  return row ? mapTransfer(row) : null;
}

export async function listTransfers(userId: string): Promise<Transfer[]> {
  const rows = await all("transfers", userId, { order: "occurred_at", ascending: false });
  return rows.map(mapTransfer);
}

/* --------------------------------------------------------------- refunds */

export async function createRefund(input: {
  userId: string; originalTxId: string; amount: number; reason: string | null;
  reference: string | null; source: "manual" | "provider_verified";
  occurredAt: string; clientRequestId: string | null;
}): Promise<Refund> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.rpc("nuvora_create_refund", {
    p_original_tx: input.originalTxId,
    p_amount: input.amount,
    p_reason: input.reason,
    p_reference: input.reference,
    p_occurred_at: input.occurredAt,
    p_client_key: input.clientRequestId,
  });
  if (error) throw new Error(error.message);
  const id = (data as { id: string }).id;
  const refund = await getRefund(input.userId, id);
  if (!refund) throw new Error("Refund berhasil dibuat tetapi gagal dibaca.");
  return refund;
}

export async function getRefund(userId: string, id: string): Promise<Refund | null> {
  const row = await one("refunds", userId, id);
  return row ? mapRefund(row) : null;
}

export async function listRefunds(userId: string): Promise<Refund[]> {
  const rows = await all("refunds", userId);
  return rows.map(mapRefund);
}

export async function getRefundByClientRequest(
  userId: string, key: string,
): Promise<Refund | null> {
  const rows = await all("refunds", userId, { filters: { client_request_id: key }, limit: 1 });
  return rows[0] ? mapRefund(rows[0]) : null;
}

/* --------------------------------------------------------------- budgets */

export async function listBudgets(userId: string): Promise<Budget[]> {
  const rows = await all("budgets", userId, {
    order: "start_date", ascending: false, filters: { is_archived: false },
  });
  return rows.map(mapBudget);
}

export async function listAllBudgets(userId: string): Promise<Budget[]> {
  const rows = await all("budgets", userId, { order: "start_date" });
  return rows.map(mapBudget);
}

export async function getBudget(userId: string, id: string): Promise<Budget | null> {
  const row = await one("budgets", userId, id);
  return row ? mapBudget(row) : null;
}

export async function createBudget(input: {
  userId: string; name: string; amount: number; period: Budget["period"];
  startDate: string; endDate: string; categoryId: string | null;
  alert50: boolean; alert80: boolean; alert100: boolean;
}): Promise<Budget> {
  const ts = nowISO();
  const row = await insert("budgets", {
    id: newId(), user_id: input.userId, name: input.name,
    amount: input.amount, period: input.period, start_date: input.startDate,
    end_date: input.endDate, category_id: input.categoryId,
    alert_50: input.alert50, alert_80: input.alert80, alert_100: input.alert100,
    created_at: ts, updated_at: ts,
  });
  await appendAudit({
    userId: input.userId, entityType: "budget", entityId: row.id,
    action: "created", summary: `Anggaran "${input.name}" dibuat`,
  });
  return mapBudget(row);
}

export async function updateBudget(
  userId: string, id: string,
  patch: {
    name: string; amount: number; period: Budget["period"]; startDate: string;
    endDate: string; categoryId: string | null; alert50: boolean;
    alert80: boolean; alert100: boolean;
  },
): Promise<Budget | null> {
  const row = await patchRow("budgets", userId, id, {
    name: patch.name, amount: patch.amount, period: patch.period,
    start_date: patch.startDate, end_date: patch.endDate,
    category_id: patch.categoryId, alert_50: patch.alert50,
    alert_80: patch.alert80, alert_100: patch.alert100, updated_at: nowISO(),
  });
  return row ? mapBudget(row) : null;
}

export async function archiveBudget(userId: string, id: string): Promise<void> {
  await patch("budgets", userId, id, { is_archived: true, updated_at: nowISO() });
}

/* -------------------------------------------------------- reconciliations */

export async function createReconciliation(input: {
  userId: string; accountId: string; recordedBalance: number; externalBalance: number;
  difference: number; note: string | null; adjustmentAmount: number;
  adjustmentReason: string;
}): Promise<Reconciliation> {
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.rpc("nuvora_create_reconciliation", {
    p_account: input.accountId,
    p_external: input.externalBalance,
    p_note: input.note,
    p_reason: input.adjustmentReason,
  });
  if (error) throw new Error(error.message);
  const id = (data as { id: string }).id;
  const reconciliation = await getReconciliation(input.userId, id);
  if (!reconciliation) throw new Error("Rekonsiliasi berhasil dibuat tetapi gagal dibaca.");
  return reconciliation;
}

export async function getReconciliation(userId: string, id: string): Promise<Reconciliation | null> {
  const row = await one("reconciliations", userId, id);
  return row ? mapReconciliation(row) : null;
}

export async function listReconciliations(userId: string): Promise<Reconciliation[]> {
  const rows = await all("reconciliations", userId, { order: "created_at", ascending: false });
  return rows.map(mapReconciliation);
}

export async function listAdjustments(userId: string, reconciliationId: string) {
  const rows = await all("reconciliation_adjustments", userId, {
    filters: { reconciliation_id: reconciliationId },
  });
  return rows.map((r) => ({
    amount: Number(r.amount), reason: r.reason, created_at: r.created_at,
  }));
}

export async function listAdjustmentsForUser(userId: string) {
  const rows = await all("reconciliation_adjustments", userId);
  return rows.map((r) => ({ accountId: r.account_id, amount: Number(r.amount) }));
}

/* ------------------------------------------------------------------ audit */

export async function appendAudit(input: {
  userId: string; entityType: string; entityId: string; action: string;
  summary: string; metadata?: string | null; actor?: string;
}): Promise<void> {
  const supabase = await getSupabaseUserClient();
  const { error } = await supabase.from("audit_logs").insert({
    id: newId(), user_id: input.userId, entity_type: input.entityType,
    entity_id: input.entityId, action: input.action, summary: input.summary,
    metadata: input.metadata ?? null, actor: input.actor ?? "user",
    created_at: nowISO(),
  });
  if (error) throw new Error(error.message);
}

export async function listAudit(userId: string, limit = 50): Promise<AuditEntry[]> {
  const rows = await all("audit_logs", userId, { order: "created_at", ascending: false, limit });
  return rows.map(mapAudit);
}

/* ------------------------------------------------------------ idempotency */

export async function getIdempotentResult(
  userId: string, key: string, endpoint: string,
): Promise<unknown | undefined> {
  const rows = await all("idempotency_keys", userId, {
    filters: { key, endpoint }, limit: 1,
  });
  return rows[0]?.result_json;
}

export async function saveIdempotentResult(
  userId: string, key: string, endpoint: string, result: unknown,
): Promise<void> {
  const supabase = await getSupabaseUserClient();
  await supabase.from("idempotency_keys").insert({
    id: newId(), user_id: userId, key, endpoint,
    result_json: result, created_at: nowISO(),
  });
}
