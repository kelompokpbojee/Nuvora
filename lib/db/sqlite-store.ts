import "server-only";

import { getDb, newId, nowISO, withTransaction } from "./client";
import type {
  Account,
  AuditEntry,
  BalanceSource,
  Budget,
  BudgetPeriod,
  Category,
  Reconciliation,
  Refund,
  Transfer,
  TxStatus,
  TxType,
  Transaction,
} from "@/types/domain";

/* ------------------------------------------------------------------ rows */

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string | null;
  locale: string;
  currency: string;
  timezone: string;
  pin_hash: string | null;
  pin_enabled: number;
  created_at: string;
  updated_at: string;
}

interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  device_name: string | null;
  created_at: string;
  last_seen_at: string;
  expires_at: string;
  revoked_at: string | null;
}

interface CategoryRow {
  id: string;
  user_id: string;
  name: string;
  kind: "expense" | "income" | "both";
  icon: string;
  color: string;
  is_system: number;
  is_archived: number;
}

interface AccountRow {
  id: string;
  user_id: string;
  name: string;
  type: Account["type"];
  opening_balance: number;
  currency: string;
  institution: string | null;
  note: string | null;
  is_archived: number;
  balance_source: BalanceSource;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

interface TransactionRow {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  type: TxType;
  amount: number;
  description: string;
  payment_method: string | null;
  note: string | null;
  occurred_at: string;
  timezone: string;
  status: TxStatus;
  is_internal_transfer: number;
  transfer_id: string | null;
  receipt_file_id: string | null;
  version: number;
  client_request_id: string | null;
  created_at: string;
  updated_at: string;
}

interface TransferRow {
  id: string;
  user_id: string;
  from_account_id: string;
  to_account_id: string;
  amount: number;
  description: string | null;
  occurred_at: string;
  status: TxStatus;
  created_at: string;
  updated_at: string;
}

interface RefundRow {
  id: string;
  user_id: string;
  original_tx_id: string;
  amount: number;
  reason: string | null;
  reference: string | null;
  source: Refund["source"];
  occurred_at: string;
  created_at: string;
}

interface BudgetRow {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  period: BudgetPeriod;
  start_date: string;
  end_date: string;
  category_id: string | null;
  alert_50: number;
  alert_80: number;
  alert_100: number;
  is_archived: number;
}

interface ReconciliationRow {
  id: string;
  user_id: string;
  account_id: string;
  recorded_balance: number;
  external_balance: number;
  difference: number;
  note: string | null;
  status: Reconciliation["status"];
  confirmed_at: string;
  created_at: string;
}

interface AuditRow {
  id: string;
  user_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  summary: string;
  metadata: string | null;
  actor: string;
  created_at: string;
}

/* --------------------------------------------------------------- mappers */

const mapCategory = (r: CategoryRow): Category => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  kind: r.kind,
  icon: r.icon,
  color: r.color,
  isSystem: !!r.is_system,
  isArchived: !!r.is_archived,
});

const mapAccount = (r: AccountRow): Account => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  type: r.type,
  openingBalance: r.opening_balance,
  currency: r.currency,
  institution: r.institution,
  note: r.note,
  isArchived: !!r.is_archived,
  balanceSource: r.balance_source,
  verifiedAt: r.verified_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapTransaction = (r: TransactionRow): Transaction => ({
  id: r.id,
  userId: r.user_id,
  accountId: r.account_id,
  categoryId: r.category_id,
  type: r.type,
  amount: r.amount,
  description: r.description,
  paymentMethod: r.payment_method,
  note: r.note,
  occurredAt: r.occurred_at,
  timezone: r.timezone,
  status: r.status,
  isInternalTransfer: !!r.is_internal_transfer,
  transferId: r.transfer_id,
  receiptFileId: r.receipt_file_id,
  version: r.version ?? 1,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapTransfer = (r: TransferRow): Transfer => ({
  id: r.id,
  userId: r.user_id,
  fromAccountId: r.from_account_id,
  toAccountId: r.to_account_id,
  amount: r.amount,
  description: r.description,
  occurredAt: r.occurred_at,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const mapRefund = (r: RefundRow): Refund => ({
  id: r.id,
  userId: r.user_id,
  originalTxId: r.original_tx_id,
  amount: r.amount,
  reason: r.reason,
  reference: r.reference,
  source: r.source,
  occurredAt: r.occurred_at,
  createdAt: r.created_at,
});

const mapBudget = (r: BudgetRow): Budget => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  amount: r.amount,
  period: r.period,
  startDate: r.start_date,
  endDate: r.end_date,
  categoryId: r.category_id,
  alert50: !!r.alert_50,
  alert80: !!r.alert_80,
  alert100: !!r.alert_100,
  isArchived: !!r.is_archived,
});

const mapReconciliation = (r: ReconciliationRow): Reconciliation => ({
  id: r.id,
  userId: r.user_id,
  accountId: r.account_id,
  recordedBalance: r.recorded_balance,
  externalBalance: r.external_balance,
  difference: r.difference,
  note: r.note,
  status: r.status,
  confirmedAt: r.confirmed_at,
  createdAt: r.created_at,
});

const mapAudit = (r: AuditRow): AuditEntry => ({
  id: r.id,
  userId: r.user_id,
  entityType: r.entity_type,
  entityId: r.entity_id,
  action: r.action,
  summary: r.summary,
  metadata: r.metadata,
  actor: r.actor,
  createdAt: r.created_at,
});

/* ------------------------------------------------------------------ users */

export const SYSTEM_CATEGORIES: Array<{
  name: string;
  kind: Category["kind"];
  icon: string;
  color: string;
}> = [
  { name: "Makanan & Minuman", kind: "expense", icon: "utensils", color: "#E6A23C" },
  { name: "Transportasi", kind: "expense", icon: "car", color: "#142B45" },
  { name: "Belanja", kind: "expense", icon: "shopping-bag", color: "#20B486" },
  { name: "Hiburan", kind: "expense", icon: "gamepad", color: "#8B5CF6" },
  { name: "Pendidikan", kind: "expense", icon: "book", color: "#3B82F6" },
  { name: "Tagihan", kind: "expense", icon: "receipt", color: "#E45B65" },
  { name: "Kesehatan", kind: "expense", icon: "heart", color: "#EC4899" },
  { name: "Kebutuhan sehari-hari", kind: "expense", icon: "home", color: "#0EA5E9" },
  { name: "Lainnya", kind: "expense", icon: "circle", color: "#718096" },
  { name: "Gaji", kind: "income", icon: "wallet", color: "#20B486" },
  { name: "Pemasukan lainnya", kind: "income", icon: "plus", color: "#20B486" },
];

export function createUser(input: {
  email: string;
  passwordHash: string;
  fullName: string | null;
}): { id: string; email: string; fullName: string | null } {
  return withTransaction(() => {
    const db = getDb();
    const id = newId("usr_");
    const ts = nowISO();
    db.prepare(
      `INSERT INTO users (id,email,password_hash,full_name,created_at,updated_at)
       VALUES (?,?,?,?,?,?)`,
    ).run(id, input.email, input.passwordHash, input.fullName, ts, ts);
    db.prepare(
      `INSERT INTO profiles (user_id, display_name, created_at, updated_at)
       VALUES (?,?,?,?)`,
    ).run(id, input.fullName, ts, ts);
    db.prepare(
      `INSERT INTO notification_preferences (user_id, updated_at) VALUES (?,?)`,
    ).run(id, ts);
    db.prepare(
      `INSERT INTO subscriptions (id,user_id,created_at,updated_at) VALUES (?,?,?,?)`,
    ).run(newId("sub_"), id, ts, ts);
    seedSystemCategories(id);
    return { id, email: input.email, fullName: input.fullName };
  });
}

export function getUserByEmail(email: string): UserRow | undefined {
  return getDb()
    .prepare("SELECT * FROM users WHERE email = ? COLLATE NOCASE")
    .get(email) as UserRow | undefined;
}

export function getUserById(id: string): UserRow | undefined {
  return getDb().prepare("SELECT * FROM users WHERE id = ?").get(id) as
    | UserRow
    | undefined;
}

export function updateUserPassword(userId: string, passwordHash: string): void {
  getDb()
    .prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?")
    .run(passwordHash, nowISO(), userId);
}

export function getProfile(userId: string): {
  displayName: string | null;
  financialGoal: string | null;
  onboarded: boolean;
  balanceHidden: boolean;
} {
  const row = getDb()
    .prepare("SELECT * FROM profiles WHERE user_id = ?")
    .get(userId) as
    | {
        display_name: string | null;
        financial_goal: string | null;
        onboarded: number;
        balance_hidden: number;
      }
    | undefined;
  return {
    displayName: row?.display_name ?? null,
    financialGoal: row?.financial_goal ?? null,
    onboarded: !!row?.onboarded,
    balanceHidden: !!row?.balance_hidden,
  };
}

export function completeOnboarding(
  userId: string,
  goal: string | null,
): void {
  getDb()
    .prepare(
      "UPDATE profiles SET onboarded = 1, financial_goal = ?, updated_at = ? WHERE user_id = ?",
    )
    .run(goal, nowISO(), userId);
}

export function updateProfile(
  userId: string,
  patch: { displayName?: string; financialGoal?: string | null },
): void {
  const fields: string[] = [];
  const values: unknown[] = [];
  if (patch.displayName !== undefined) {
    fields.push("display_name = ?");
    values.push(patch.displayName);
  }
  if (patch.financialGoal !== undefined) {
    fields.push("financial_goal = ?");
    values.push(patch.financialGoal);
  }
  if (fields.length === 0) return;
  fields.push("updated_at = ?");
  values.push(nowISO(), userId);
  getDb()
    .prepare(`UPDATE profiles SET ${fields.join(", ")} WHERE user_id = ?`)
    .run(...values);
}

export function setBalanceHidden(userId: string, hidden: boolean): void {
  getDb()
    .prepare(
      "UPDATE profiles SET balance_hidden = ?, updated_at = ? WHERE user_id = ?",
    )
    .run(hidden ? 1 : 0, nowISO(), userId);
}

/* --------------------------------------------------------------- sessions */

export function createSession(input: {
  userId: string;
  tokenHash: string;
  deviceName: string | null;
  expiresAt: string;
}): void {
  const ts = nowISO();
  getDb()
    .prepare(
      `INSERT INTO sessions (id,user_id,token_hash,device_name,created_at,last_seen_at,expires_at)
       VALUES (?,?,?,?,?,?,?)`,
    )
    .run(
      newId("ses_"),
      input.userId,
      input.tokenHash,
      input.deviceName,
      ts,
      ts,
      input.expiresAt,
    );
}

export function getSessionByTokenHash(tokenHash: string): SessionRow | undefined {
  return getDb()
    .prepare("SELECT * FROM sessions WHERE token_hash = ?")
    .get(tokenHash) as SessionRow | undefined;
}

export function touchSession(id: string): void {
  getDb()
    .prepare("UPDATE sessions SET last_seen_at = ? WHERE id = ?")
    .run(nowISO(), id);
}

export function revokeSession(id: string, userId: string): void {
  getDb()
    .prepare("UPDATE sessions SET revoked_at = ? WHERE id = ? AND user_id = ?")
    .run(nowISO(), id, userId);
}

export function revokeAllSessions(userId: string): void {
  getDb()
    .prepare("UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL")
    .run(nowISO(), userId);
}

export function listSessions(userId: string): Array<{
  id: string;
  deviceName: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  current: boolean;
}> {
  const rows = getDb()
    .prepare(
      "SELECT * FROM sessions WHERE user_id = ? ORDER BY last_seen_at DESC",
    )
    .all(userId) as SessionRow[];
  return rows.map((r) => ({
    id: r.id,
    deviceName: r.device_name,
    createdAt: r.created_at,
    lastSeenAt: r.last_seen_at,
    expiresAt: r.expires_at,
    current: false,
  }));
}

/* -------------------------------------------------------------- categories */

export function seedSystemCategories(userId: string): void {
  const db = getDb();
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO categories
      (id,user_id,name,kind,icon,color,is_system,created_at,updated_at)
     VALUES (?,?,?,?,?,?,1,?,?)`,
  );
  const ts = nowISO();
  for (const c of SYSTEM_CATEGORIES) {
    stmt.run(newId("cat_"), userId, c.name, c.kind, c.icon, c.color, ts, ts);
  }
}

export function listCategories(userId: string): Category[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM categories WHERE user_id = ? AND is_archived = 0 ORDER BY kind, name",
    )
    .all(userId) as CategoryRow[];
  return rows.map(mapCategory);
}

export function getCategory(userId: string, id: string): Category | null {
  const row = getDb()
    .prepare("SELECT * FROM categories WHERE id = ? AND user_id = ?")
    .get(id, userId) as CategoryRow | undefined;
  return row ? mapCategory(row) : null;
}

/* ---------------------------------------------------------------- accounts */

export function listAccounts(userId: string): Account[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM accounts WHERE user_id = ? AND is_archived = 0 ORDER BY created_at ASC",
    )
    .all(userId) as AccountRow[];
  return rows.map(mapAccount);
}

export function listArchivedAccounts(userId: string): Account[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM accounts WHERE user_id = ? AND is_archived = 1 ORDER BY updated_at DESC",
    )
    .all(userId) as AccountRow[];
  return rows.map(mapAccount);
}

export function getAccount(userId: string, id: string): Account | null {
  const row = getDb()
    .prepare("SELECT * FROM accounts WHERE id = ? AND user_id = ?")
    .get(id, userId) as AccountRow | undefined;
  return row ? mapAccount(row) : null;
}

export function createAccount(input: {
  userId: string;
  name: string;
  type: Account["type"];
  openingBalance: number;
  institution: string | null;
  note: string | null;
}): Account {
  const id = newId("acc_");
  const ts = nowISO();
  getDb()
    .prepare(
      `INSERT INTO accounts
        (id,user_id,name,type,opening_balance,institution,note,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      id,
      input.userId,
      input.name,
      input.type,
      input.openingBalance,
      input.institution,
      input.note,
      ts,
      ts,
    );
  appendAudit({
    userId: input.userId,
    entityType: "account",
    entityId: id,
    action: "created",
    summary: `Akun "${input.name}" dibuat`,
  });
  return getAccount(input.userId, id)!;
}

export function updateAccount(
  userId: string,
  id: string,
  patch: {
    name: string;
    type: Account["type"];
    institution: string | null;
    note: string | null;
  },
): Account | null {
  const ts = nowISO();
  getDb()
    .prepare(
      `UPDATE accounts SET name=?, type=?, institution=?, note=?, updated_at=?
       WHERE id=? AND user_id=?`,
    )
    .run(
      patch.name,
      patch.type,
      patch.institution,
      patch.note,
      ts,
      id,
      userId,
    );
  appendAudit({
    userId,
    entityType: "account",
    entityId: id,
    action: "updated",
    summary: `Akun "${patch.name}" diperbarui`,
  });
  return getAccount(userId, id);
}

export function archiveAccount(userId: string, id: string): void {
  getDb()
    .prepare(
      "UPDATE accounts SET is_archived = 1, updated_at = ? WHERE id = ? AND user_id = ?",
    )
    .run(nowISO(), id, userId);
  appendAudit({
    userId,
    entityType: "account",
    entityId: id,
    action: "archived",
    summary: "Akun diarsipkan",
  });
}

/* ------------------------------------------------------------ transactions */

export interface TxFilters {
  accountId?: string;
  categoryId?: string;
  type?: TxType;
  status?: TxStatus;
  fromDate?: string;
  toDate?: string;
  search?: string;
  sort?: "newest" | "oldest" | "amount_desc" | "amount_asc";
  limit?: number;
  offset?: number;
}

export function listTransactions(
  userId: string,
  filters: TxFilters = {},
): Transaction[] {
  const where: string[] = ["user_id = ?"];
  const params: unknown[] = [userId];
  if (filters.accountId) {
    where.push("account_id = ?");
    params.push(filters.accountId);
  }
  if (filters.categoryId) {
    where.push("category_id = ?");
    params.push(filters.categoryId);
  }
  if (filters.type) {
    where.push("type = ?");
    params.push(filters.type);
  }
  if (filters.status) {
    where.push("status = ?");
    params.push(filters.status);
  }
  if (filters.fromDate) {
    where.push("occurred_at >= ?");
    params.push(filters.fromDate);
  }
  if (filters.toDate) {
    where.push("occurred_at <= ?");
    params.push(filters.toDate);
  }
  if (filters.search) {
    where.push("LOWER(description) LIKE ?");
    params.push(`%${filters.search.toLowerCase()}%`);
  }
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const offset = Math.max(filters.offset ?? 0, 0);
  const order =
    filters.sort === "oldest"
      ? "occurred_at ASC, created_at ASC"
      : filters.sort === "amount_desc"
        ? "amount DESC, occurred_at DESC"
        : filters.sort === "amount_asc"
          ? "amount ASC, occurred_at DESC"
          : "occurred_at DESC, created_at DESC";
  const rows = getDb()
    .prepare(
      `SELECT * FROM transactions WHERE ${where.join(" AND ")}
       ORDER BY ${order} LIMIT ? OFFSET ?`,
    )
    .all(...params, limit, offset) as TransactionRow[];
  return rows.map(mapTransaction);
}

export function getTransaction(
  userId: string,
  id: string,
): Transaction | null {
  const row = getDb()
    .prepare("SELECT * FROM transactions WHERE id = ? AND user_id = ?")
    .get(id, userId) as TransactionRow | undefined;
  return row ? mapTransaction(row) : null;
}

export function getTransactionByClientRequest(
  userId: string,
  clientRequestId: string,
): Transaction | null {
  const row = getDb()
    .prepare(
      "SELECT * FROM transactions WHERE user_id = ? AND client_request_id = ?",
    )
    .get(userId, clientRequestId) as TransactionRow | undefined;
  return row ? mapTransaction(row) : null;
}

export interface NewTransaction {
  userId: string;
  accountId: string;
  categoryId: string | null;
  type: TxType;
  amount: number;
  description: string;
  paymentMethod: string | null;
  note: string | null;
  occurredAt: string;
  status: TxStatus;
  clientRequestId: string | null;
}

export function insertTransaction(input: NewTransaction): Transaction {
  const id = newId("tx_");
  const ts = nowISO();
  getDb()
    .prepare(
      `INSERT INTO transactions
        (id,user_id,account_id,category_id,type,amount,description,payment_method,
         note,occurred_at,status,client_request_id,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      id,
      input.userId,
      input.accountId,
      input.categoryId,
      input.type,
      input.amount,
      input.description,
      input.paymentMethod,
      input.note,
      input.occurredAt,
      input.status,
      input.clientRequestId,
      ts,
      ts,
    );
  appendStatusHistory({
    transactionId: id,
    userId: input.userId,
    fromStatus: null,
    toStatus: input.status,
    reason: "Transaksi dibuat",
  });
  appendAudit({
    userId: input.userId,
    entityType: "transaction",
    entityId: id,
    action: "created",
    summary: `${input.type === "income" ? "Pemasukan" : "Pengeluaran"} ${input.amount} — ${input.description}`,
  });
  return getTransaction(input.userId, id)!;
}

export function updateTransaction(
  userId: string,
  id: string,
  patch: {
    accountId: string;
    categoryId: string | null;
    amount: number;
    description: string;
    paymentMethod: string | null;
    note: string | null;
    occurredAt: string;
    version?: number;
  },
): Transaction | null {
  const ts = nowISO();
  getDb()
    .prepare(
      `UPDATE transactions SET account_id=?, category_id=?, amount=?, description=?,
        payment_method=?, note=?, occurred_at=?, version=?, updated_at=?
       WHERE id=? AND user_id=?`,
    )
    .run(
      patch.accountId,
      patch.categoryId,
      patch.amount,
      patch.description,
      patch.paymentMethod,
      patch.note,
      patch.occurredAt,
      patch.version ?? 1,
      ts,
      id,
      userId,
    );
  appendAudit({
    userId,
    entityType: "transaction",
    entityId: id,
    action: "updated",
    summary: "Transaksi diperbarui",
  });
  return getTransaction(userId, id);
}

export function setTransactionStatus(
  userId: string,
  id: string,
  to: TxStatus,
  reason?: string,
): Transaction | null {
  const current = getTransaction(userId, id);
  if (!current) return null;
  const ts = nowISO();
  getDb()
    .prepare(
      "UPDATE transactions SET status = ?, updated_at = ? WHERE id = ? AND user_id = ?",
    )
    .run(to, ts, id, userId);
  appendStatusHistory({
    transactionId: id,
    userId,
    fromStatus: current.status,
    toStatus: to,
    reason: reason ?? null,
  });
  appendAudit({
    userId,
    entityType: "transaction",
    entityId: id,
    action: `status:${to}`,
    summary: `Status transaksi diubah menjadi ${to}`,
  });
  return getTransaction(userId, id);
}

export function appendStatusHistory(input: {
  transactionId: string;
  userId: string;
  fromStatus: TxStatus | null;
  toStatus: TxStatus;
  reason: string | null;
}): void {
  getDb()
    .prepare(
      `INSERT INTO transaction_status_history
        (id,transaction_id,user_id,from_status,to_status,reason,created_at)
       VALUES (?,?,?,?,?,?,?)`,
    )
    .run(
      newId("tsh_"),
      input.transactionId,
      input.userId,
      input.fromStatus,
      input.toStatus,
      input.reason,
      nowISO(),
    );
}

export function listStatusHistory(
  userId: string,
  transactionId: string,
): Array<{ fromStatus: string | null; toStatus: string; reason: string | null; createdAt: string }> {
  const rows = getDb()
    .prepare(
      `SELECT from_status,to_status,reason,created_at
       FROM transaction_status_history
       WHERE transaction_id = ? AND user_id = ? ORDER BY created_at ASC`,
    )
    .all(transactionId, userId) as Array<{
    from_status: string | null;
    to_status: string;
    reason: string | null;
    created_at: string;
  }>;
  return rows.map((r) => ({
    fromStatus: r.from_status,
    toStatus: r.to_status,
    reason: r.reason,
    createdAt: r.created_at,
  }));
}

/* --------------------------------------------------------------- transfers */

export function createTransfer(input: {
  userId: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  description: string | null;
  occurredAt: string;
  clientRequestId: string | null;
}): Transfer {
  return withTransaction(() => {
    const id = newId("trf_");
    const ts = nowISO();
    getDb()
      .prepare(
        `INSERT INTO transfers
          (id,user_id,from_account_id,to_account_id,amount,description,occurred_at,status,client_request_id,created_at,updated_at)
         VALUES (?,?,?,?,?,?,?,'completed',?,?,?)`,
      )
      .run(
        id,
        input.userId,
        input.fromAccountId,
        input.toAccountId,
        input.amount,
        input.description,
        input.occurredAt,
        input.clientRequestId,
        ts,
        ts,
      );
    appendAudit({
      userId: input.userId,
      entityType: "transfer",
      entityId: id,
      action: "created",
      summary: `Transfer internal ${input.amount}`,
    });
    return getTransfer(input.userId, id)!;
  });
}

export function getTransfer(userId: string, id: string): Transfer | null {
  const row = getDb()
    .prepare("SELECT * FROM transfers WHERE id = ? AND user_id = ?")
    .get(id, userId) as TransferRow | undefined;
  return row ? mapTransfer(row) : null;
}

export function listTransfers(userId: string): Transfer[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM transfers WHERE user_id = ? ORDER BY occurred_at DESC",
    )
    .all(userId) as TransferRow[];
  return rows.map(mapTransfer);
}

/* ----------------------------------------------------------------- refunds */

export function createRefund(input: {
  userId: string;
  originalTxId: string;
  amount: number;
  reason: string | null;
  reference: string | null;
  source: Refund["source"];
  occurredAt: string;
  clientRequestId: string | null;
}): Refund {
  return withTransaction(() => {
    const id = newId("ref_");
    getDb()
      .prepare(
        `INSERT INTO refunds
          (id,user_id,original_tx_id,amount,reason,reference,source,occurred_at,client_request_id,created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        id,
        input.userId,
        input.originalTxId,
        input.amount,
        input.reason,
        input.reference,
        input.source,
        input.occurredAt,
        input.clientRequestId,
        nowISO(),
      );
    appendAudit({
      userId: input.userId,
      entityType: "refund",
      entityId: id,
      action: "created",
      summary: `Pengembalian dana ${input.amount} untuk transaksi ${input.originalTxId}`,
    });
    return getRefund(input.userId, id)!;
  });
}

export function getRefund(userId: string, id: string): Refund | null {
  const row = getDb()
    .prepare("SELECT * FROM refunds WHERE id = ? AND user_id = ?")
    .get(id, userId) as RefundRow | undefined;
  return row ? mapRefund(row) : null;
}

export function listRefunds(userId: string): Refund[] {
  const rows = getDb()
    .prepare("SELECT * FROM refunds WHERE user_id = ?")
    .all(userId) as RefundRow[];
  return rows.map(mapRefund);
}

export function getRefundByClientRequest(
  userId: string,
  key: string,
): Refund | null {
  const row = getDb()
    .prepare(
      "SELECT * FROM refunds WHERE user_id = ? AND client_request_id = ?",
    )
    .get(userId, key) as RefundRow | undefined;
  return row ? mapRefund(row) : null;
}

/* ----------------------------------------------------------------- budgets */

export function listBudgets(userId: string): Budget[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM budgets WHERE user_id = ? AND is_archived = 0 ORDER BY start_date DESC",
    )
    .all(userId) as BudgetRow[];
  return rows.map(mapBudget);
}

export function listAllBudgets(userId: string): Budget[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM budgets WHERE user_id = ? ORDER BY start_date DESC",
    )
    .all(userId) as BudgetRow[];
  return rows.map(mapBudget);
}

export function getBudget(userId: string, id: string): Budget | null {
  const row = getDb()
    .prepare("SELECT * FROM budgets WHERE id = ? AND user_id = ?")
    .get(id, userId) as BudgetRow | undefined;
  return row ? mapBudget(row) : null;
}

export function createBudget(input: {
  userId: string;
  name: string;
  amount: number;
  period: BudgetPeriod;
  startDate: string;
  endDate: string;
  categoryId: string | null;
  alert50: boolean;
  alert80: boolean;
  alert100: boolean;
}): Budget {
  const id = newId("bud_");
  const ts = nowISO();
  getDb()
    .prepare(
      `INSERT INTO budgets
        (id,user_id,name,amount,period,start_date,end_date,category_id,alert_50,alert_80,alert_100,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      id,
      input.userId,
      input.name,
      input.amount,
      input.period,
      input.startDate,
      input.endDate,
      input.categoryId,
      input.alert50 ? 1 : 0,
      input.alert80 ? 1 : 0,
      input.alert100 ? 1 : 0,
      ts,
      ts,
    );
  appendAudit({
    userId: input.userId,
    entityType: "budget",
    entityId: id,
    action: "created",
    summary: `Anggaran "${input.name}" dibuat`,
  });
  return getBudget(input.userId, id)!;
}

export function updateBudget(
  userId: string,
  id: string,
  patch: {
    name: string;
    amount: number;
    period: BudgetPeriod;
    startDate: string;
    endDate: string;
    categoryId: string | null;
    alert50: boolean;
    alert80: boolean;
    alert100: boolean;
  },
): Budget | null {
  getDb()
    .prepare(
      `UPDATE budgets SET name=?,amount=?,period=?,start_date=?,end_date=?,category_id=?,
        alert_50=?,alert_80=?,alert_100=?,updated_at=?
       WHERE id=? AND user_id=?`,
    )
    .run(
      patch.name,
      patch.amount,
      patch.period,
      patch.startDate,
      patch.endDate,
      patch.categoryId,
      patch.alert50 ? 1 : 0,
      patch.alert80 ? 1 : 0,
      patch.alert100 ? 1 : 0,
      nowISO(),
      id,
      userId,
    );
  return getBudget(userId, id);
}

export function archiveBudget(userId: string, id: string): void {
  getDb()
    .prepare(
      "UPDATE budgets SET is_archived = 1, updated_at = ? WHERE id = ? AND user_id = ?",
    )
    .run(nowISO(), id, userId);
}

/* ----------------------------------------------------------- reconciliations */

export function createReconciliation(input: {
  userId: string;
  accountId: string;
  recordedBalance: number;
  externalBalance: number;
  difference: number;
  note: string | null;
  adjustmentAmount: number;
  adjustmentReason: string;
}): Reconciliation {
  return withTransaction(() => {
    const id = newId("rec_");
    const ts = nowISO();
    getDb()
      .prepare(
        `INSERT INTO reconciliations
          (id,user_id,account_id,recorded_balance,external_balance,difference,note,status,confirmed_at,created_at)
         VALUES (?,?,?,?,?,?,?,'completed',?,?)`,
      )
      .run(
        id,
        input.userId,
        input.accountId,
        input.recordedBalance,
        input.externalBalance,
        input.difference,
        input.note,
        ts,
        ts,
      );
    if (input.adjustmentAmount !== 0) {
      getDb()
        .prepare(
          `INSERT INTO reconciliation_adjustments
            (id,reconciliation_id,user_id,account_id,amount,reason,created_at)
           VALUES (?,?,?,?,?,?,?)`,
        )
        .run(
          newId("rad_"),
          id,
          input.userId,
          input.accountId,
          input.adjustmentAmount,
          input.adjustmentReason,
          ts,
        );
    }
    appendAudit({
      userId: input.userId,
      entityType: "reconciliation",
      entityId: id,
      action: "confirmed",
      summary: `Rekonsiliasi dikonfirmasi, penyesuaian ${input.adjustmentAmount}`,
    });
    return getReconciliation(input.userId, id)!;
  });
}

export function getReconciliation(
  userId: string,
  id: string,
): Reconciliation | null {
  const row = getDb()
    .prepare("SELECT * FROM reconciliations WHERE id = ? AND user_id = ?")
    .get(id, userId) as ReconciliationRow | undefined;
  return row ? mapReconciliation(row) : null;
}

export function listReconciliations(userId: string): Reconciliation[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM reconciliations WHERE user_id = ? ORDER BY created_at DESC",
    )
    .all(userId) as ReconciliationRow[];
  return rows.map(mapReconciliation);
}

export function listAdjustments(userId: string, reconciliationId: string) {
  return getDb()
    .prepare(
      `SELECT amount,reason,created_at FROM reconciliation_adjustments
       WHERE user_id = ? AND reconciliation_id = ?`,
    )
    .all(userId, reconciliationId) as Array<{
    amount: number;
    reason: string;
    created_at: string;
  }>;
}

export function listAdjustmentsForUser(
  userId: string,
): Array<{ accountId: string; amount: number }> {
  const rows = getDb()
    .prepare(
      "SELECT account_id, amount FROM reconciliation_adjustments WHERE user_id = ?",
    )
    .all(userId) as Array<{ account_id: string; amount: number }>;
  return rows.map((r) => ({ accountId: r.account_id, amount: r.amount }));
}

/* ------------------------------------------------------------------- audit */

export function appendAudit(input: {
  userId: string;
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  metadata?: string | null;
  actor?: string;
}): void {
  getDb()
    .prepare(
      `INSERT INTO audit_logs
        (id,user_id,entity_type,entity_id,action,summary,metadata,actor,created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
    )
    .run(
      newId("aud_"),
      input.userId,
      input.entityType,
      input.entityId,
      input.action,
      input.summary,
      input.metadata ?? null,
      input.actor ?? "user",
      nowISO(),
    );
}

export function listAudit(userId: string, limit = 50): AuditEntry[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT ?",
    )
    .all(userId, limit) as AuditRow[];
  return rows.map(mapAudit);
}

/* ------------------------------------------------------------- idempotency */

export function getIdempotentResult(
  userId: string,
  key: string,
  endpoint: string,
): unknown | undefined {
  const row = getDb()
    .prepare(
      "SELECT result_json FROM idempotency_keys WHERE user_id = ? AND key = ? AND endpoint = ?",
    )
    .get(userId, key, endpoint) as { result_json: string } | undefined;
  return row ? JSON.parse(row.result_json) : undefined;
}

export function saveIdempotentResult(
  userId: string,
  key: string,
  endpoint: string,
  result: unknown,
): void {
  getDb()
    .prepare(
      `INSERT OR IGNORE INTO idempotency_keys (id,user_id,key,endpoint,result_json,created_at)
       VALUES (?,?,?,?,?,?)`,
    )
    .run(newId("idem_"), userId, key, endpoint, JSON.stringify(result), nowISO());
}
