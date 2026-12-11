import { ok, requireUser, unauthorized } from "@/lib/api";
import {
  getProfile,
  listAccounts,
  listAudit,
  listBudgets,
  listCategories,
  listRecurring,
  listRefunds,
  listTransactions,
  listTransfers,
  listAdjustmentsForUser,
} from "@/lib/db/store";
import { getNotifications } from "@/lib/db/aux-store";
import {
  computeAccountBalances,
  computeBudgetProgress,
  computeDashboardSummary,
  categoryBreakdown,
  monthlyTrend,
} from "@/lib/finance/engine";
import {
  addDaysYMD,
  currentMonthRange,
  jakartaToday,
  monthRange,
} from "@/lib/finance/dates";

export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();

  const url = new URL(req.url);
  const year = Number(url.searchParams.get("year"));
  const month = Number(url.searchParams.get("month"));
  const range =
    year >= 2000 && month >= 1 && month <= 12
      ? monthRange(year, month)
      : currentMonthRange();

  const today = jakartaToday();
  const [accounts, transactions, transfers, refunds, budgets, categories, adjustments, profile, recurring, notifications] =
    await Promise.all([
      listAccounts(user.id),
      listTransactions(user.id, { limit: 200 }),
      listTransfers(user.id),
      listRefunds(user.id),
      listBudgets(user.id),
      listCategories(user.id),
      listAdjustmentsForUser(user.id),
      getProfile(user.id),
      listRecurring(user.id),
      getNotifications(user.id),
    ]);

  const ledger = { accounts, transactions, transfers, refunds, adjustments };
  const balances = computeAccountBalances(ledger);
  const summary = computeDashboardSummary(ledger, budgets, range);
  const progress = computeBudgetProgress(budgets, transactions, refunds, range);
  const breakdown = categoryBreakdown(transactions, refunds, range);
  const categoryNames = new Map(categories.map((c) => [c.id, c]));

  const trendMonths: ReturnType<typeof monthRange>[] = [];
  const [y, m] = range.startYMD.split("-").map(Number);
  for (let i = 2; i >= 0; i--) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    trendMonths.push(monthRange(d.getUTCFullYear(), d.getUTCMonth() + 1));
  }

  const upcoming: Array<{ kind: string; label: string; date: string }> = [];
  const soon = addDaysYMD(today, 30);
  for (const b of budgets) {
    if (b.endDate >= today && b.endDate <= soon) {
      upcoming.push({ kind: "budget_end", label: `Anggaran "${b.name}" berakhir`, date: b.endDate });
    }
  }
  for (const r of recurring) {
    if (!r.isCancelled && !r.isPaused && r.nextRunDate >= today && r.nextRunDate <= soon) {
      upcoming.push({
        kind: "recurring",
        label: `${r.type === "income" ? "Pemasukan" : "Tagihan"} "${r.description}"`,
        date: r.nextRunDate,
      });
    }
  }
  upcoming.sort((a, b) => a.date.localeCompare(b.date));

  const alerts = (notifications as Array<{ id: string; kind: string; title: string; body: string | null; read: boolean }>)
    .filter((n) => !n.read && ["budget_alert", "unusual_expense", "bill_reminder", "saving_reminder"].includes(n.kind))
    .slice(0, 3)
    .map((n) => ({ id: n.id, kind: n.kind, title: n.title, body: n.body }));

  return ok({
    range: { start: range.startYMD, end: range.endYMD, label: range.label },
    summary,
    accounts: accounts.map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      balanceSource: a.balanceSource,
      balance: balances.get(a.id)?.balance ?? a.openingBalance,
    })),
    accountBalances: [...balances.values()],
    budgets: progress,
    categoryBreakdown: breakdown.map((s) => ({
      categoryId: s.categoryId,
      categoryName: s.categoryId
        ? categoryNames.get(s.categoryId)?.name ?? "Kategori dihapus"
        : "Tanpa kategori",
      color: s.categoryId
        ? categoryNames.get(s.categoryId)?.color ?? "#718096"
        : "#718096",
      amount: s.amount,
    })),
    trend: monthlyTrend(transactions, refunds, trendMonths),
    recentTransactions: transactions.filter((t) => t.status === "completed").slice(0, 8),
    upcoming,
    alerts,
    balanceHidden: profile.balanceHidden,
    recentAudit: await listAudit(user.id, 5),
  });
}
