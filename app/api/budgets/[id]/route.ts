import { badRequest, notFound, ok, requireUser, unauthorized, zodMessage } from "@/lib/api";
import { archiveBudget, getBudget, updateBudget } from "@/lib/db/store";
import { budgetSchema } from "@/lib/validators";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const budget = await getBudget(user.id, id);
  if (!budget) return notFound("Anggaran tidak ditemukan.");
  return ok({ budget });
}

export async function PATCH(req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const existing = await getBudget(user.id, id);
  if (!existing) return notFound("Anggaran tidak ditemukan.");
  const body = await req.json().catch(() => null);
  const parsed = budgetSchema.partial().safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;
  const budget = await updateBudget(user.id, id, {
    name: p.name ?? existing.name,
    amount: p.amount ?? existing.amount,
    period: p.period ?? existing.period,
    startDate: p.startDate ?? existing.startDate,
    endDate: p.endDate ?? existing.endDate,
    categoryId: p.categoryId === undefined ? existing.categoryId : p.categoryId,
    alert50: p.alert50 ?? existing.alert50,
    alert80: p.alert80 ?? existing.alert80,
    alert100: p.alert100 ?? existing.alert100,
  });
  return ok({ budget });
}

export async function DELETE(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!(await getBudget(user.id, id))) return notFound("Anggaran tidak ditemukan.");
  await archiveBudget(user.id, id);
  return ok({ success: true });
}
