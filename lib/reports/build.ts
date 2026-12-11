import "server-only";

import {
  listAccounts,
  listAdjustmentsForUser,
  listBudgets,
  listCategories,
  listRecurring,
  listRefunds,
  listSavingsContributions,
  listSavingsGoals,
  listTransactions,
  listTransfers,
} from "@/lib/db/store";
import {
  categoryBreakdown,
  computeAccountBalances,
  computeBudgetProgress,
  computeTotals,
  isQualifying,
} from "@/lib/finance/engine";
import { monthRange, yearRange, jakartaToday } from "@/lib/finance/dates";
import { formatIDR } from "@/lib/money";
import { computeGoalProgress } from "@/lib/finance/goals";
import { buildSimplePdf } from "./pdf";

import type { ReportKind, ReportData } from "./types";

export type { ReportKind, ReportData } from "./types";
export { toCsv } from "./serialize";

export function toPdf(report: ReportData): Buffer {
  const lines = [
    report.title,
    `Periode: ${report.period}`,
    `Mata uang: ${report.currency}`,
    `Dibuat: ${report.generatedAt}`,
    "",
    report.columns.join("  |  "),
    ...report.rows.map((r) => r.join("  |  ")),
  ];
  return buildSimplePdf(`NUVORA - ${report.title}`, lines);
}

export async function buildReport(
  userId: string,
  kind: ReportKind,
  year: number,
  month: number,
): Promise<ReportData> {
  const generatedAt = new Date().toISOString();
  const range = kind === "annual" ? yearRange(year) : monthRange(year, month);
  const [accounts, transactions, transfers, refunds, budgets, categories, recurring, goals, contributions, adjustments] =
    await Promise.all([
      listAccounts(userId), listTransactions(userId, { limit: 200 }), listTransfers(userId),
      listRefunds(userId), listBudgets(userId), listCategories(userId), listRecurring(userId),
      listSavingsGoals(userId), listSavingsContributions(userId), listAdjustmentsForUser(userId),
    ]);
  const ledger = { accounts, transactions, transfers, refunds, adjustments };
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
  const inPeriod = transactions.filter((t) => t.occurredAt >= range.start && t.occurredAt <= range.end);
  const base = {
    currency: "IDR" as const,
    generatedAt,
    period: `${range.startYMD} - ${range.endYMD} (Asia/Jakarta)`,
  };

  if (kind === "monthly" || kind === "annual") {
    const totals = computeTotals({ ...ledger, transactions: inPeriod });
    return {
      ...base,
      title: kind === "monthly" ? "Laporan Bulanan" : `Ringkasan Tahunan ${year}`,
      periodLabel: range.label,
      columns: ["Komponen", "Nominal (IDR)"],
      rows: [
        ["Pemasukan", String(totals.totalIncome)],
        ["Pengeluaran", String(totals.totalExpense)],
        ["Arus kas bersih", String(totals.netCashFlow)],
        ["Total saldo tercatat", String(totals.totalBalance)],
        ["Jumlah transaksi selesai", String(inPeriod.filter(isQualifying).length)],
      ],
    };
  }

  if (kind === "category") {
    const totals = categoryBreakdown(inPeriod, refunds, range);
    return {
      ...base,
      title: "Laporan Kategori Pengeluaran",
      periodLabel: range.label,
      columns: ["Kategori", "Nominal (IDR)"],
      rows: totals.map((s) => [categoryNames.get(s.categoryId ?? "") ?? "Tanpa kategori", String(s.amount)]),
    };
  }

  if (kind === "account") {
    const balances = computeAccountBalances(ledger);
    return {
      ...base,
      title: "Laporan Akun",
      periodLabel: range.label,
      columns: ["Akun", "Jenis", "Sumber saldo", "Saldo (IDR)"],
      rows: accounts.map((a) => [
        a.name, a.type,
        a.balanceSource === "provider_verified" ? "Terverifikasi" : a.balanceSource === "imported" ? "Diimpor" : "Tercatat",
        String(balances.get(a.id)?.balance ?? a.openingBalance),
      ]),
    };
  }

  if (kind === "budget") {
    const progress = computeBudgetProgress(budgets, transactions, refunds, range);
    return {
      ...base,
      title: "Kinerja Anggaran",
      periodLabel: range.label,
      columns: ["Anggaran", "Nominal", "Terpakai", "Sisa", "Persentase"],
      rows: progress.map((p) => [
        p.budget.name, String(p.budget.amount), String(p.spent),
        String(p.remaining), String(p.usedPercent ?? 0),
      ]),
    };
  }

  if (kind === "recurring") {
    return {
      ...base,
      title: "Laporan Pengeluaran Berulang",
      periodLabel: range.label,
      columns: ["Deskripsi", "Jenis", "Frekuensi", "Nominal (IDR)", "Berikutnya", "Status"],
      rows: recurring.map((r) => [
        r.description, r.type, r.frequency, String(r.amount), r.nextRunDate,
        r.isCancelled ? "Dibatalkan" : r.isPaused ? "Dijeda" : "Aktif",
      ]),
    };
  }

  return {
    ...base,
    title: "Perkembangan Tabungan",
    periodLabel: range.label,
    columns: ["Target", "Target nominal", "Terkumpul", "Terverifikasi", "Hanya dilacak", "Progres (%)"],
    rows: goals.map((g) => {
      const p = computeGoalProgress(g, contributions.filter((c) => c.goalId === g.id), jakartaToday());
      return [g.name, String(g.targetAmount), String(p.saved), String(p.verified), String(p.trackedOnly), String(p.percent ?? 0)];
    }),
  };
}

export { formatIDR };
