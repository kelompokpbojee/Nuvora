import { ok, requireUser, unauthorized } from "@/lib/api";
import { executeDueRecurring } from "@/lib/finance/recurring-executor";

/** Execute due recurring transactions. Safe to call repeatedly (idempotent). */
export async function POST() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const result = await executeDueRecurring(user.id);
  return ok(result);
}
