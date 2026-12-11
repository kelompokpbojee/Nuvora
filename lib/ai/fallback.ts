import "server-only";

import {
  listAccounts,
  listBudgets,
  listRefunds,
  listTransactions,
  listTransfers,
  listAdjustmentsForUser,
  listCategories,
} from "@/lib/db/store";
import {
  computeBudgetProgress,
  computeTotals,
  categoryBreakdown,
} from "@/lib/finance/engine";
import { currentMonthRange } from "@/lib/finance/dates";
import { formatIDR } from "@/lib/money";

/** Deterministic insights used when AI is unavailable, over quota, or fails. */
export async function buildAiFallback(userId: string, question: string) {
  const range = currentMonthRange();
  const [accounts, transactions, transfers, refunds, budgets, adjustments, categories] =
    await Promise.all([
      listAccounts(userId),
      listTransactions(userId, { limit: 200 }),
      listTransfers(userId),
      listRefunds(userId),
      listBudgets(userId),
      listAdjustmentsForUser(userId),
      listCategories(userId),
    ]);

  const totals = computeTotals({
    accounts, transactions, transfers, refunds, adjustments,
  });
  const periodTotals = computeTotals({
    accounts,
    transactions: transactions.filter((t) => t.occurredAt >= range.start && t.occurredAt <= range.end),
    transfers,
    refunds,
    adjustments,
  });
  const budgetProgress = computeBudgetProgress(budgets, transactions, refunds, range);
  const categoriesById = new Map(categories.map((c) => [c.id, c.name]));
  const top = categoryBreakdown(transactions, refunds, range)[0];
  const remainingBudget = budgetProgress.reduce((s, b) => s + Math.max(0, b.remaining), 0);

  const q = question.toLowerCase();
  let answer: string;
  if (q.includes("pengeluaran") || q.includes("keluar")) {
    answer = `Pengeluaran selesai periode ${range.label} adalah ${formatIDR(periodTotals.totalExpense)}. Angka ini tidak memasukkan transfer internal dan transaksi yang dibatalkan.`;
  } else if (q.includes("kategori") || q.includes("paling")) {
    answer = top
      ? `Kategori pengeluaran terbesar periode ${range.label} adalah ${categoriesById.get(top.categoryId ?? "") ?? "Tanpa kategori"} sebesar ${formatIDR(top.amount)}.`
      : "Belum ada cukup pengeluaran berkategori pada periode ini untuk menentukan kategori terbesar.";
  } else if (q.includes("anggaran") || q.includes("aman")) {
    answer = `Sisa anggaran periode ini adalah ${formatIDR(remainingBudget)} dari ${budgetProgress.length} anggaran aktif. Transfer internal tidak dihitung.`;
  } else if (q.includes("hemat") || q.includes("nabung")) {
    answer = top
      ? `Fokus evaluasi pada kategori ${categoriesById.get(top.categoryId ?? "") ?? "Tanpa kategori"} (${formatIDR(top.amount)}). Mulai dari transaksi kecil yang berulang; wawasan ini deterministik dari catatanmu.`
      : "Mulai dengan mencatat pengeluaran secara konsisten agar pola penghematan dapat dilihat.";
  } else {
    answer = `Ringkasan ${range.label}: pemasukan ${formatIDR(periodTotals.totalIncome)}, pengeluaran ${formatIDR(periodTotals.totalExpense)}, arus kas bersih ${formatIDR(periodTotals.netCashFlow)}, total saldo tercatat ${formatIDR(totals.totalBalance)}.`;
  }

  const basis = `Dihitung dari ${transactions.length} transaksi tersimpan, ${budgetProgress.length} anggaran aktif, dan ${accounts.length} akun. Periode ${range.startYMD} — ${range.endYMD} (Asia/Jakarta).`;

  return { answer, basis, source: "fallback" as const };
}

export function aiUnavailableAnswer() {
  return {
    answer: "Asisten AI belum dikonfigurasi. Wawasan dasar tetap tersaji dari catatan keuanganmu.",
    basis: "Dihitung dari data transaksi lokal yang telah kamu izinkan.",
    source: "fallback" as const,
  };
}
