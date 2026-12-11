import { ok, requireUser, unauthorized } from "@/lib/api";
import {
  listAllBudgets,
  listRefunds,
  listTransactions,
} from "@/lib/db/store";
import { computeBudgetProgress } from "@/lib/finance/engine";

/** Historical performance of archived budgets, computed from actual transactions. */
export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const [all, transactions, refunds] = await Promise.all([
    listAllBudgets(user.id),
    listTransactions(user.id, { limit: 200 }),
    listRefunds(user.id),
  ]);
  const archived = all.filter((b) => b.isArchived);
  return ok({
    history: computeBudgetProgress(archived, transactions, refunds, undefined, true),
  });
}
