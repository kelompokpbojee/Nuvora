import { describe, expect, it } from "vitest";
import {
  categoryBreakdown,
  computeAccountBalances,
  computeBudgetProgress,
  computeDashboardSummary,
  computeTotals,
  detectDuplicate,
  inRange,
  isQualifying,
  validateRefund,
  validateStatusTransition,
} from "./engine";
import { currentMonthRange, monthRange } from "./dates";
import { formatIDR, parseAmountToIDR } from "@/lib/money";
import type {
  Account,
  Budget,
  Refund,
  Transaction,
  Transfer,
} from "@/types/domain";

function account(id: string, opening = 0): Account {
  return {
    id,
    userId: "u1",
    name: id,
    type: "cash",
    openingBalance: opening,
    currency: "IDR",
    institution: null,
    note: null,
    isArchived: false,
    balanceSource: "recorded",
    verifiedAt: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function tx(overrides: Partial<Transaction> & { id: string }): Transaction {
  return {
    userId: "u1",
    accountId: "a1",
    categoryId: null,
    type: "expense",
    amount: 1000,
    description: "Transaksi",
    paymentMethod: null,
    note: null,
    occurredAt: "2026-06-15T04:00:00.000Z",
    timezone: "Asia/Jakarta",
    status: "completed",
    isInternalTransfer: false,
    transferId: null,
    receiptFileId: null,
    version: 1,
    createdAt: "2026-06-15T04:00:00.000Z",
    updatedAt: "2026-06-15T04:00:00.000Z",
    ...overrides,
  };
}

function refund(overrides: Partial<Refund> & { id: string; originalTxId: string; amount: number }): Refund {
  return {
    userId: "u1",
    reason: "Test",
    reference: null,
    source: "manual",
    occurredAt: "2026-06-16T04:00:00.000Z",
    createdAt: "2026-06-16T04:00:00.000Z",
    ...overrides,
  };
}

const ledger = {
  accounts: [account("a1"), account("a2")],
  transactions: [] as Transaction[],
  transfers: [] as Transfer[],
  refunds: [] as Refund[],
  adjustments: [] as { accountId: string; amount: number }[],
};

describe("parsing uang (IDR)", () => {
  it("mem-parsing format Indonesia", () => {
    expect(parseAmountToIDR("1500000")).toBe(1_500_000);
    expect(parseAmountToIDR("1.500.000")).toBe(1_500_000);
    expect(parseAmountToIDR("Rp 1.500.000")).toBe(1_500_000);
    expect(parseAmountToIDR("1,5 jt")).toBe(1_500_000);
    expect(parseAmountToIDR("500rb")).toBe(500_000);
  });
  it("menolak input tidak valid", () => {
    expect(parseAmountToIDR("-1000")).toBeNull();
    expect(parseAmountToIDR("1.2.3")).toBeNull();
    expect(parseAmountToIDR("abc")).toBeNull();
    expect(parseAmountToIDR("0")).toBeNull();
  });
  it("mengizinkan nol untuk saldo awal", () => {
    expect(parseAmountToIDR("0", true)).toBe(0);
  });
  it("menampilkan Rupiah dengan benar", () => {
    expect(formatIDR(1_500_000)).toContain("1.500.000");
  });
});

describe("invarian saldo & arus kas", () => {
  it("contoh spesifikasi: 2jt + 3jt - 1,5jt = 3,5jt", () => {
    const totals = computeTotals({
      ...ledger,
      accounts: [account("a1", 2_000_000)],
      transactions: [
        tx({ id: "t1", type: "income", amount: 3_000_000 }),
        tx({ id: "t2", type: "expense", amount: 1_500_000 }),
      ],
    });
    expect(totals.totalBalance).toBe(3_500_000);
    expect(totals.totalIncome).toBe(3_000_000);
    expect(totals.totalExpense).toBe(1_500_000);
    expect(totals.netCashFlow).toBe(1_500_000);
  });

  it("hanya transaksi completed yang memengaruhi keuangan", () => {
    const totals = computeTotals({
      ...ledger,
      transactions: [
        tx({ id: "t1", amount: 1000, status: "completed" }),
        tx({ id: "t2", amount: 5000, status: "pending" }),
        tx({ id: "t3", amount: 7000, status: "cancelled" }),
        tx({ id: "t4", amount: 9000, status: "failed" }),
        tx({ id: "t5", amount: 2000, status: "draft" }),
      ],
    });
    expect(totals.totalExpense).toBe(1000);
    expect(isQualifying(tx({ id: "x", status: "pending" }))).toBe(false);
  });

  it("transfer internal tidak mengubah total gabungan dan bukan pemasukan/pengeluaran", () => {
    const before = computeTotals({
      ...ledger,
      transactions: [tx({ id: "t1", type: "income", amount: 5_000_000 })],
    });
    const after = computeTotals({
      ...ledger,
      transactions: [tx({ id: "t1", type: "income", amount: 5_000_000 })],
      transfers: [
        {
          id: "tr1",
          userId: "u1",
          fromAccountId: "a1",
          toAccountId: "a2",
          amount: 2_000_000,
          description: null,
          occurredAt: "2026-06-15T04:00:00.000Z",
          status: "completed",
          createdAt: "2026-06-15T04:00:00.000Z",
          updatedAt: "2026-06-15T04:00:00.000Z",
        },
      ],
    });
    expect(after.totalBalance).toBe(before.totalBalance);
    expect(after.totalIncome).toBe(before.totalIncome);
    expect(after.totalExpense).toBe(before.totalExpense);
    const balances = computeAccountBalances({
      ...ledger,
      transfers: [
        {
          id: "tr1",
          userId: "u1",
          fromAccountId: "a1",
          toAccountId: "a2",
          amount: 2_000_000,
          description: null,
          occurredAt: "2026-06-15T04:00:00.000Z",
          status: "completed",
          createdAt: "2026-06-15T04:00:00.000Z",
          updatedAt: "2026-06-15T04:00:00.000Z",
        },
      ],
    });
    expect(balances.get("a1")!.balance).toBe(-2_000_000);
    expect(balances.get("a2")!.balance).toBe(2_000_000);
  });

  it("transfer berstatus pending tidak memengaruhi saldo", () => {
    const balances = computeAccountBalances({
      ...ledger,
      transfers: [
        {
          id: "tr1",
          userId: "u1",
          fromAccountId: "a1",
          toAccountId: "a2",
          amount: 1000,
          description: null,
          occurredAt: "2026-06-15T04:00:00.000Z",
          status: "pending",
          createdAt: "2026-06-15T04:00:00.000Z",
          updatedAt: "2026-06-15T04:00:00.000Z",
        },
      ],
    });
    expect(balances.get("a1")!.balance).toBe(0);
    expect(balances.get("a2")!.balance).toBe(0);
  });
});

describe("pengembalian dana", () => {
  const original = tx({ id: "t1", amount: 1_000_000, type: "expense" });

  it("mengurangi pengeluaran efektif dan mengembalikan dana ke akun asal", () => {
    const totals = computeTotals({
      ...ledger,
      transactions: [original],
      refunds: [refund({ id: "r1", originalTxId: "t1", amount: 400_000 })],
    });
    expect(totals.totalExpense).toBe(600_000);
    expect(totals.totalBalance).toBe(-600_000);
  });

  it("mencegah pengembalian melebihi nominal asli", () => {
    const check = validateRefund({
      original,
      existingRefunds: [refund({ id: "r1", originalTxId: "t1", amount: 700_000 })],
      amount: 400_000,
    });
    expect(check.ok).toBe(false);
    expect(check.reason).toContain("melebihi");
  });

  it("mengizinkan pengembalian sebagian hingga batas", () => {
    const check = validateRefund({
      original,
      existingRefunds: [refund({ id: "r1", originalTxId: "t1", amount: 700_000 })],
      amount: 300_000,
    });
    expect(check.ok).toBe(true);
  });

  it("menolak refund transaksi bukan pengeluaran / bukan completed", () => {
    expect(
      validateRefund({
        original: tx({ id: "t2", type: "income", status: "completed" }),
        existingRefunds: [],
        amount: 100,
      }).ok,
    ).toBe(false);
    expect(
      validateRefund({
        original: tx({ id: "t3", status: "pending" }),
        existingRefunds: [],
        amount: 100,
      }).ok,
    ).toBe(false);
  });
});

describe("transisi status", () => {
  it("mengizinkan alur yang valid", () => {
    expect(validateStatusTransition("draft", "pending").ok).toBe(true);
    expect(validateStatusTransition("pending", "completed").ok).toBe(true);
    expect(validateStatusTransition("pending", "cancelled").ok).toBe(true);
  });
  it("menolak transisi mustahil", () => {
    expect(validateStatusTransition("failed", "completed").ok).toBe(false);
    expect(validateStatusTransition("cancelled", "pending").ok).toBe(false);
    expect(validateStatusTransition("completed", "pending").ok).toBe(false);
  });
});

describe("anggaran", () => {
  const budget: Budget = {
    id: "b1",
    userId: "u1",
    name: "Makan",
    amount: 1_000_000,
    period: "monthly",
    startDate: "2026-06-01",
    endDate: "2026-06-30",
    categoryId: "cat1",
    alert50: true,
    alert80: true,
    alert100: true,
    isArchived: false,
  };

  it("menghitung sisa dan persentase serta mengecualikan transfer", () => {
    const result = computeBudgetProgress(
      [budget],
      [
        tx({ id: "t1", amount: 400_000, categoryId: "cat1" }),
        tx({ id: "t2", amount: 300_000, categoryId: "cat2" }),
        tx({ id: "t3", amount: 500_000, categoryId: "cat1", isInternalTransfer: true }),
        tx({ id: "t4", amount: 100_000, categoryId: "cat1", status: "cancelled" }),
      ],
      [],
    );
    expect(result[0].spent).toBe(400_000);
    expect(result[0].remaining).toBe(600_000);
    expect(result[0].usedPercent).toBe(40);
    expect(result[0].status).toBe("safe");
  });

  it("menghitung ulang saat transaksi dikembalikan dananya", () => {
    const result = computeBudgetProgress(
      [budget],
      [tx({ id: "t1", amount: 600_000, categoryId: "cat1" })],
      [refund({ id: "r1", originalTxId: "t1", amount: 200_000 })],
    );
    expect(result[0].spent).toBe(400_000);
    expect(result[0].status).toBe("safe");
  });

  it("memberi status warning, danger, exceeded", () => {
    const p = (amount: number) =>
      computeBudgetProgress([budget], [tx({ id: "t", amount, categoryId: "cat1" })], [])[0]
        .status;
    expect(p(500_000)).toBe("warning");
    expect(p(800_000)).toBe("danger");
    expect(p(1_200_000)).toBe("exceeded");
  });
});

describe("periode & wawasan", () => {
  it("batas bulan Asia/Jakarta benar", () => {
    const range = monthRange(2026, 6);
    expect(range.start).toBe("2026-05-31T17:00:00.000Z");
    expect(range.end).toBe("2026-06-30T16:59:59.999Z");
  });

  it("filter periode mencakup batas", () => {
    const range = monthRange(2026, 6);
    expect(inRange("2026-06-01T00:00:00+07:00", range)).toBe(true);
    expect(inRange("2026-06-30T23:59:00+07:00", range)).toBe(true);
    expect(inRange("2026-07-01T00:00:00+07:00", range)).toBe(false);
  });

  it("ringkasan dasbor memakai data aktual dan mengecualikan transfer", () => {
    const txs = [
      tx({ id: "t1", type: "income", amount: 3_000_000, occurredAt: "2026-06-10T04:00:00.000Z" }),
      tx({ id: "t2", amount: 1_000_000, occurredAt: "2026-06-11T04:00:00.000Z" }),
      tx({ id: "t3", amount: 2_000_000, isInternalTransfer: true, occurredAt: "2026-06-12T04:00:00.000Z" }),
    ];
    const summary = computeDashboardSummary(
      { ...ledger, transactions: txs },
      [],
      monthRange(2026, 6),
    );
    expect(summary.totalIncome).toBe(3_000_000);
    expect(summary.totalExpense).toBe(1_000_000);
    expect(summary.netCashFlow).toBe(2_000_000);
    expect(summary.transactionCount).toBe(2);
  });

  it("pengeluaran per kategori diurutkan dan dikurangi refund", () => {
    const slices = categoryBreakdown(
      [
        tx({ id: "t1", amount: 500_000, categoryId: "c1" }),
        tx({ id: "t2", amount: 900_000, categoryId: "c2" }),
      ],
      [refund({ id: "r1", originalTxId: "t2", amount: 100_000 })],
    );
    expect(slices[0].categoryId).toBe("c2");
    expect(slices[0].amount).toBe(800_000);
  });
});

describe("deteksi duplikat", () => {
  it("menemukan transaksi serupa dalam jendela waktu", () => {
    const existing = tx({ id: "t1", amount: 50_000, description: "Kopi" });
    const match = detectDuplicate([existing], {
      accountId: "a1",
      amount: 50_000,
      description: "kopi",
      occurredAt: "2026-06-15T04:05:00.000Z",
    });
    expect(match?.id).toBe("t1");
  });
  it("tidak menandai transaksi berbeda", () => {
    const existing = tx({ id: "t1", amount: 50_000, description: "Kopi" });
    expect(
      detectDuplicate([existing], {
        accountId: "a1",
        amount: 75_000,
        description: "Kopi",
        occurredAt: "2026-06-15T04:05:00.000Z",
      }),
    ).toBeNull();
  });
});
