export type TxType = "income" | "expense";
export type TxStatus =
  | "draft"
  | "pending"
  | "completed"
  | "failed"
  | "cancelled";
export type AccountType = "cash" | "bank" | "ewallet" | "savings" | "custom";
export type BalanceSource = "recorded" | "imported" | "provider_verified";
export type BudgetPeriod = "weekly" | "monthly" | "custom";

export interface Account {
  id: string;
  userId: string;
  name: string;
  type: AccountType;
  openingBalance: number;
  currency: string;
  institution: string | null;
  note: string | null;
  isArchived: boolean;
  balanceSource: BalanceSource;
  verifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  userId: string;
  name: string;
  kind: "expense" | "income" | "both";
  icon: string;
  color: string;
  isSystem: boolean;
  isArchived: boolean;
}

export interface Transaction {
  id: string;
  userId: string;
  accountId: string;
  categoryId: string | null;
  type: TxType;
  amount: number;
  description: string;
  paymentMethod: string | null;
  note: string | null;
  occurredAt: string;
  timezone: string;
  status: TxStatus;
  isInternalTransfer: boolean;
  transferId: string | null;
  receiptFileId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface Transfer {
  id: string;
  userId: string;
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  description: string | null;
  occurredAt: string;
  status: TxStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Refund {
  id: string;
  userId: string;
  originalTxId: string;
  amount: number;
  reason: string | null;
  reference: string | null;
  source: "manual" | "provider_verified";
  occurredAt: string;
  createdAt: string;
}

export interface Budget {
  id: string;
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
  isArchived: boolean;
}

export interface BudgetProgress {
  budget: Budget;
  spent: number;
  remaining: number;
  usedPercent: number | null;
  status: "safe" | "warning" | "danger" | "exceeded";
}

export interface Reconciliation {
  id: string;
  userId: string;
  accountId: string;
  recordedBalance: number;
  externalBalance: number;
  difference: number;
  note: string | null;
  status: "pending" | "completed" | "cancelled";
  confirmedAt: string;
  createdAt: string;
}

export interface DashboardSummary {
  totalBalance: number;
  totalIncome: number;
  totalExpense: number;
  netCashFlow: number;
  remainingBudget: number;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
  accountCount: number;
  transactionCount: number;
}

export interface AuditEntry {
  id: string;
  userId: string;
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  metadata: string | null;
  actor: string;
  createdAt: string;
}
