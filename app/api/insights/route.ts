import { ok, requireUser, unauthorized } from "@/lib/api";
import {
  listBudgets,
  listRecurring,
  listRefunds,
  listTransactions,
} from "@/lib/db/store";
import {
  computeBudgetProgress,
  computeTotals,
  isQualifying,
} from "@/lib/finance/engine";
import { detectUnusual } from "@/lib/finance/rules";
import { addDaysYMD, currentMonthRange, jakartaToday } from "@/lib/finance/dates";
import { formatIDR } from "@/lib/money";

function weekRanges(today: string, count = 7) {
  const base = new Date(`${today}T12:00:00+07:00`);
  const daysFromMonday = (base.getUTCDay() + 6) % 7;
  const monday = addDaysYMD(today, -daysFromMonday);
  const ranges: Array<{ key: string; start: string; end: string; label: string }> = [];
  for (let i = count - 1; i >= 0; i--) {
    const start = addDaysYMD(monday, -7 * i);
    const end = addDaysYMD(start, 6);
    const d = new Date(`${end}T12:00:00+07:00`);
    ranges.push({
      key: start,
      start,
      end,
      label: `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${String(d.getUTCDate()).padStart(2, "0")}`,
    });
  }
  return ranges;
}

/** Deterministic insights from the user's own records. No fabricated statistics. */
export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();

  const today = jakartaToday();
  const range = currentMonthRange();
  const [transactions, refunds, recurring, budgets] = await Promise.all([
    listTransactions(user.id, { limit: 200 }),
    listRefunds(user.id),
    listRecurring(user.id),
    listBudgets(user.id),
  ]);
  const qualified = transactions.filter(isQualifying);
  const hasData = qualified.length > 0;

  const monthly = weekRanges(today).map((w) => {
    const total = computeTotals({
      accounts: [],
      transactions: transactions.filter((t) => t.occurredAt >= `${w.start}T00:00:00+07:00` && t.occurredAt <= `${w.end}T23:59:59+07:00`),
      transfers: [],
      refunds,
      adjustments: [],
    });
    return { key: w.key, label: w.label, income: total.totalIncome, expense: total.totalExpense };
  });

  const unusual = qualified
    .filter((t) => t.type === "expense" && t.amount > 0)
    .map((t) => {
      const peers = qualified.filter((o) => o.id !== t.id && o.type === "expense" && o.categoryId === t.categoryId);
      const result = detectUnusual(
        peers.map((o) => ({ amount: o.amount, categoryId: o.categoryId })),
        { amount: t.amount, categoryId: t.categoryId },
      );
      return { id: t.id, description: t.description, amount: t.amount, reason: result.reason, ratio: result.ratio };
    })
    .filter((u) => u.ratio !== null && u.ratio > 2)
    .sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))
    .slice(0, 3);

  const active = recurring.filter((r) => !r.isCancelled && !r.isPaused);
  const monthlyTotal = Math.round(active.reduce((sum, r) => {
    const factor = r.frequency === "daily" ? 30 : r.frequency === "weekly" ? 4.3 : r.frequency === "monthly" ? 1 : 1 / 12;
    return sum + r.amount * factor;
  }, 0));

  const progress = computeBudgetProgress(budgets, transactions, refunds, range);
  const budgetTotal = progress.reduce((s, p) => s + p.budget.amount, 0);
  const budgetSpent = progress.reduce((s, p) => s + p.spent, 0);
  const budgetRemaining = progress.reduce((s, p) => s + Math.max(0, p.remaining), 0);
  const overCount = progress.filter((p) => p.status === "exceeded" || p.status === "danger").length;

  const totals = computeTotals({
    accounts: [],
    transactions: qualified.filter((t) => t.occurredAt >= range.start && t.occurredAt <= range.end),
    transfers: [],
    refunds,
    adjustments: [],
  });
  const byCategory = new Map<string | null, number>();
  for (const t of qualified) {
    if (t.type !== "expense" || t.occurredAt < range.start || t.occurredAt > range.end) continue;
    byCategory.set(t.categoryId, (byCategory.get(t.categoryId) ?? 0) + t.amount);
  }
  const top = [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0];
  const savings: string[] = [];
  if (top && totals.totalExpense > 0) {
    const share = Math.round((top[1] / totals.totalExpense) * 100);
    if (share >= 20) savings.push(`Kategori terbesar menyumbang ${share}% pengeluaran bulan ini (${formatIDR(top[1])}). Evaluasi transaksi di kategori ini terlebih dahulu.`);
  }
  if (monthlyTotal > 0) savings.push(`Komitmen berulang sekitar ${formatIDR(monthlyTotal)} per bulan. Tinjau langganan yang tidak dipakai.`);
  if (overCount > 0) savings.push(`${overCount} anggaran sudah mendekati atau melebihi batas. Tunda pengeluaran opsional sampai periode berikutnya.`);
  if (savings.length === 0 && hasData) savings.push("Pengeluaran sudah tersebar merata. Pertahankan kebiasaan mencatat dan tinjau kategori terbesar tiap bulan.");

  return ok({
    period: { label: range.label, start: range.startYMD, end: range.endYMD },
    hasData,
    weekly: monthly,
    unusual,
    recurring: { count: active.length, monthlyTotal, items: active.slice(0, 5).map((r) => ({ description: r.description, amount: r.amount, frequency: r.frequency, nextRunDate: r.nextRunDate })) },
    budget: { count: progress.length, total: budgetTotal, spent: budgetSpent, remaining: budgetRemaining, overCount },
    savings,
  });
}
