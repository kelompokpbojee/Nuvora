import { ok, requireUser, unauthorized } from "@/lib/api";
import {
  getNotificationPreferences,
  insertNotification,
  listBudgets,
  listRecurring,
  listRefunds,
  listSavingsContributions,
  listSavingsGoals,
  listTransactions,
} from "@/lib/db/store";
import { computeBudgetProgress } from "@/lib/finance/engine";
import { buildNotifications } from "@/lib/finance/notifications";
import { currentMonthRange, jakartaToday } from "@/lib/finance/dates";

/** Generate deterministic notifications; dedupe keys prevent duplicates. */
export async function POST() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const today = jakartaToday();
  const [budgets, transactions, refunds, recurring, goals, contributions, preferences] =
    await Promise.all([
      listBudgets(user.id),
      listTransactions(user.id, { limit: 200 }),
      listRefunds(user.id),
      listRecurring(user.id),
      listSavingsGoals(user.id),
      listSavingsContributions(user.id),
      getNotificationPreferences(user.id),
    ]);

  const candidates = buildNotifications({
    today,
    budgets: computeBudgetProgress(budgets, transactions, refunds, currentMonthRange()),
    recurring,
    goals,
    contributions,
    transactions,
    preferences,
    pendingSync: 0,
  });

  let created = 0;
  let skipped = 0;
  for (const candidate of candidates) {
    const result = await insertNotification({
      userId: user.id,
      kind: candidate.kind,
      title: candidate.title,
      body: candidate.body,
      dedupeKey: candidate.dedupeKey,
    });
    if (result) created++;
    else skipped++;
  }
  return ok({ created, skipped, total: candidates.length, generatedAt: new Date().toISOString() });
}
