/**
 * NUVORA financial engine — pure, deterministic, exact integer arithmetic.
 *
 * INVARIANTS (also covered by tests):
 *  1. Only `completed` transactions affect balances, income, expense or budgets.
 *  2. Internal transfers never affect income/expense and never change the
 *     combined balance of a user's accounts.
 *  3. Refunds reduce the effective expense of the original transaction and
 *     return money to the original account. They never create income.
 *  4. A refund can never exceed the still-refundable amount of its original.
 *  5. Status transitions are explicit and validated.
 *  6. No floating point is used for any monetary value.
 */

import type {
  Account,
  Budget,
  BudgetProgress,
  DashboardSummary,
  Refund,
  Transaction,
  Transfer,
  TxStatus,
} from "@/types/domain";
import { assertMoney, percent } from "@/lib/money";
import { dayEndISO, dayStartISO, type DateRange } from "./dates";

export interface Adjustment {
  accountId: string;
  amount: number;
}

export interface Ledger {
  accounts: Account[];
  transactions: Transaction[];
  transfers: Transfer[];
  refunds: Refund[];
  adjustments: Adjustment[];
}

export interface AccountBalance {
  accountId: string;
  openingBalance: number;
  balance: number;
  income: number;
  expense: number;
}

export interface Totals {
  totalBalance: number;
  totalIncome: number;
  totalExpense: number;
  netCashFlow: number;
}

/** A transaction counts only when completed and not an internal transfer. */
export function isQualifying(tx: Transaction): boolean {
  return tx.status === "completed" && !tx.isInternalTransfer;
}

function refundableExpenseIds(refunds: Refund[], transactions: Transaction[]) {
  const qualifying = new Set(
    transactions.filter(isQualifying).filter((t) => t.type === "expense").map((t) => t.id),
  );
  return new Set(refunds.filter((r) => qualifying.has(r.originalTxId)).map((r) => r.originalTxId));
}

/* ------------------------------------------------------------- balances */

export function computeAccountBalances(ledger: Ledger): Map<string, AccountBalance> {
  const balances = new Map<string, AccountBalance>();
  for (const account of ledger.accounts) {
    assertMoney(account.openingBalance);
    balances.set(account.id, {
      accountId: account.id,
      openingBalance: account.openingBalance,
      balance: account.openingBalance,
      income: 0,
      expense: 0,
    });
  }

  const qualifyingExpense = new Set(
    ledger.transactions
      .filter(isQualifying)
      .filter((t) => t.type === "expense")
      .map((t) => t.id),
  );

  for (const tx of ledger.transactions) {
    if (!isQualifying(tx)) continue;
    const entry = balances.get(tx.accountId);
    if (!entry) continue;
    assertMoney(tx.amount);
    if (tx.type === "income") {
      entry.income += tx.amount;
      entry.balance += tx.amount;
    } else {
      entry.expense += tx.amount;
      entry.balance -= tx.amount;
    }
  }

  // Refunds return money to the original account and reduce effective expense.
  for (const refund of ledger.refunds) {
    if (!qualifyingExpense.has(refund.originalTxId)) continue;
    const original = ledger.transactions.find((t) => t.id === refund.originalTxId);
    if (!original) continue;
    const entry = balances.get(original.accountId);
    if (!entry) continue;
    assertMoney(refund.amount);
    entry.balance += refund.amount;
    entry.expense -= refund.amount;
  }

  // Transfers: source loses, destination gains; global total is unchanged.
  for (const transfer of ledger.transfers) {
    if (transfer.status !== "completed") continue;
    assertMoney(transfer.amount);
    const from = balances.get(transfer.fromAccountId);
    const to = balances.get(transfer.toAccountId);
    if (from) from.balance -= transfer.amount;
    if (to) to.balance += transfer.amount;
  }

  // Explicit, audited reconciliation adjustments.
  for (const adjustment of ledger.adjustments) {
    assertMoney(adjustment.amount);
    const entry = balances.get(adjustment.accountId);
    if (entry) entry.balance += adjustment.amount;
  }

  return balances;
}

export function computeTotals(ledger: Ledger): Totals {
  const balances = computeAccountBalances(ledger);
  let totalBalance = 0;
  for (const entry of balances.values()) {
    totalBalance += entry.balance;
  }

  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of ledger.transactions) {
    if (!isQualifying(tx)) continue;
    assertMoney(tx.amount);
    if (tx.type === "income") totalIncome += tx.amount;
    else totalExpense += tx.amount;
  }

  const refundedIds = refundableExpenseIds(ledger.refunds, ledger.transactions);
  for (const id of refundedIds) {
    for (const refund of ledger.refunds) {
      if (refund.originalTxId === id) {
        assertMoney(refund.amount);
        totalExpense -= refund.amount;
      }
    }
  }

  return {
    totalBalance,
    totalIncome,
    totalExpense,
    netCashFlow: totalIncome - totalExpense,
  };
}

/* --------------------------------------------------------------- periods */

export function inRange(iso: string, range: DateRange): boolean {
  const t = Date.parse(iso);
  return t >= Date.parse(range.start) && t <= Date.parse(range.end);
}

export function filterTransactions(
  transactions: Transaction[],
  range: DateRange,
): Transaction[] {
  return transactions.filter((tx) => inRange(tx.occurredAt, range));
}

/* ---------------------------------------------------------------- budgets */

export function computeBudgetProgress(
  budgets: Budget[],
  transactions: Transaction[],
  refunds: Refund[],
  rangeOverride?: DateRange,
  includeArchived = false,
): BudgetProgress[] {
  const active = includeArchived ? budgets : budgets.filter((b) => !b.isArchived);
  const originalById = new Map(transactions.map((t) => [t.id, t]));
  const refundsByTx = new Map<string, number>();
  for (const refund of refunds) {
    refundsByTx.set(
      refund.originalTxId,
      (refundsByTx.get(refund.originalTxId) ?? 0) + refund.amount,
    );
  }

  return active.map((budget) => {
    const start = rangeOverride
      ? Date.parse(rangeOverride.start)
      : Date.parse(dayStartISO(budget.startDate));
    const end = rangeOverride
      ? Date.parse(rangeOverride.end)
      : Date.parse(dayEndISO(budget.endDate));

    let spent = 0;
    for (const tx of transactions) {
      if (!isQualifying(tx) || tx.type !== "expense") continue;
      if (budget.categoryId && tx.categoryId !== budget.categoryId) continue;
      const t = Date.parse(tx.occurredAt);
      if (t < start || t > end) continue;
      spent += tx.amount - (refundsByTx.get(tx.id) ?? 0);
    }
    if (spent < 0) spent = 0;

    const usedPercent = percent(spent, budget.amount);
    const p = usedPercent ?? 0;
    let status: BudgetProgress["status"] = "safe";
    if (p >= 100) status = "exceeded";
    else if (p >= 80) status = "danger";
    else if (p >= 50) status = "warning";

    return {
      budget,
      spent,
      remaining: budget.amount - spent,
      usedPercent,
      status,
    };
  });
}

/* -------------------------------------------------------------- dashboard */

export function computeDashboardSummary(
  ledger: Ledger,
  budgets: Budget[],
  range: DateRange,
): DashboardSummary {
  const totals = computeTotals(ledger);
  const periodTransactions = filterTransactions(ledger.transactions, range);
  const periodLedger: Ledger = { ...ledger, transactions: periodTransactions };
  const periodTotals = computeTotals(periodLedger);
  const progress = computeBudgetProgress(budgets, ledger.transactions, ledger.refunds, range);
  const remainingBudget = progress.reduce((sum, p) => sum + Math.max(0, p.remaining), 0);

  return {
    totalBalance: totals.totalBalance,
    totalIncome: periodTotals.totalIncome,
    totalExpense: periodTotals.totalExpense,
    netCashFlow: periodTotals.netCashFlow,
    remainingBudget,
    periodLabel: range.label,
    periodStart: range.startYMD,
    periodEnd: range.endYMD,
    accountCount: ledger.accounts.filter((a) => !a.isArchived).length,
    transactionCount: periodTransactions.filter(isQualifying).length,
  };
}

/* ---------------------------------------------------------------- insights */

export interface CategorySlice {
  categoryId: string | null;
  amount: number;
}

export function categoryBreakdown(
  transactions: Transaction[],
  refunds: Refund[],
  range?: DateRange,
): CategorySlice[] {
  const refundsByTx = new Map<string, number>();
  for (const r of refunds) {
    refundsByTx.set(r.originalTxId, (refundsByTx.get(r.originalTxId) ?? 0) + r.amount);
  }
  const totals = new Map<string | null, number>();
  for (const tx of transactions) {
    if (!isQualifying(tx) || tx.type !== "expense") continue;
    if (range && !inRange(tx.occurredAt, range)) continue;
    const amount = tx.amount - (refundsByTx.get(tx.id) ?? 0);
    if (amount <= 0) continue;
    const key = tx.categoryId ?? "__uncategorized__";
    totals.set(key, (totals.get(key) ?? 0) + amount);
  }
  return [...totals.entries()]
    .map(([categoryId, amount]) => ({ categoryId, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export interface TrendPoint {
  key: string;
  label: string;
  income: number;
  expense: number;
}

export function monthlyTrend(
  transactions: Transaction[],
  refunds: Refund[],
  months: DateRange[],
): TrendPoint[] {
  const refundsByTx = new Map<string, number>();
  for (const r of refunds) {
    refundsByTx.set(r.originalTxId, (refundsByTx.get(r.originalTxId) ?? 0) + r.amount);
  }
  return months.map((range) => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (!isQualifying(tx) || !inRange(tx.occurredAt, range)) continue;
      if (tx.type === "income") income += tx.amount;
      else expense += tx.amount - (refundsByTx.get(tx.id) ?? 0);
    }
    return {
      key: range.startYMD,
      label: range.label,
      income,
      expense,
    };
  });
}

/* --------------------------------------------------------------- rules */

const ALLOWED_TRANSITIONS: Record<TxStatus, TxStatus[]> = {
  draft: ["pending", "completed", "cancelled"],
  pending: ["completed", "failed", "cancelled"],
  completed: ["cancelled"], // only with an explicit, audited reason
  failed: [],
  cancelled: [],
};

export function validateStatusTransition(
  from: TxStatus,
  to: TxStatus,
): { ok: boolean; reason?: string } {
  if (from === to) return { ok: false, reason: "Status tidak berubah." };
  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    return {
      ok: false,
      reason: `Transisi status ${from} → ${to} tidak diizinkan.`,
    };
  }
  if (from === "completed" && to === "cancelled") {
    return {
      ok: true,
      reason: "Pembatalan transaksi selesai wajib memiliki alasan dan tercatat di audit.",
    };
  }
  return { ok: true };
}

export function validateRefund(input: {
  original: Transaction;
  existingRefunds: Refund[];
  amount: number;
}): { ok: boolean; reason?: string } {
  const { original, existingRefunds, amount } = input;
  if (original.status !== "completed") {
    return { ok: false, reason: "Hanya transaksi selesai yang dapat dikembalikan dananya." };
  }
  if (original.type !== "expense") {
    return { ok: false, reason: "Pengembalian dana hanya untuk transaksi pengeluaran." };
  }
  if (original.isInternalTransfer) {
    return { ok: false, reason: "Transfer internal tidak dapat dikembalikan dananya." };
  }
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return { ok: false, reason: "Nominal pengembalian tidak valid." };
  }
  const already = existingRefunds
    .filter((r) => r.originalTxId === original.id)
    .reduce((sum, r) => sum + r.amount, 0);
  if (already + amount > original.amount) {
    return {
      ok: false,
      reason: `Pengembalian melebihi sisa yang dapat dikembalikan (${original.amount - already}).`,
    };
  }
  return { ok: true };
}

/** Simple, explainable duplicate detector for the MVP. */
export function detectDuplicate(
  candidates: Transaction[],
  next: Pick<Transaction, "accountId" | "amount" | "description" | "occurredAt">,
  windowMs = 10 * 60 * 1000,
): Transaction | null {
  const t = Date.parse(next.occurredAt);
  const desc = next.description.trim().toLowerCase();
  return (
    candidates.find((tx) => {
      if (tx.accountId !== next.accountId || tx.amount !== next.amount) return false;
      if (tx.description.trim().toLowerCase() !== desc) return false;
      return Math.abs(Date.parse(tx.occurredAt) - t) <= windowMs;
    }) ?? null
  );
}
