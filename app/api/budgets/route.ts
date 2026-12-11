import {
  badRequest,
  ok,
  requireUser,
  unauthorized,
  zodMessage,
} from "@/lib/api";
import { createBudget, listAllBudgets, listBudgets } from "@/lib/db/store";
import { budgetSchema } from "@/lib/validators";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const [budgets, all] = await Promise.all([
    listBudgets(user.id),
    listAllBudgets(user.id),
  ]);
  return ok({ budgets, archived: all.filter((b) => b.isArchived) });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = budgetSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;
  if (p.endDate < p.startDate) {
    return badRequest("Tanggal akhir harus setelah tanggal mulai.");
  }
  const budget = await createBudget({
    userId: user.id,
    name: p.name,
    amount: p.amount,
    period: p.period,
    startDate: p.startDate,
    endDate: p.endDate,
    categoryId: p.categoryId ?? null,
    alert50: p.alert50,
    alert80: p.alert80,
    alert100: p.alert100,
  });
  return ok({ budget }, 201);
}
