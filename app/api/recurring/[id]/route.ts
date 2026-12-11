import { badRequest, notFound, ok, requireUser, unauthorized, zodMessage } from "@/lib/api";
import {
  getRecurring,
  setRecurringFlag,
  updateRecurring,
} from "@/lib/db/store";
import { recurringSchema } from "@/lib/validators-stage3";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const current = await getRecurring(user.id, id);
  if (!current) return notFound("Jadwal tidak ditemukan.");

  const body = await req.json().catch(() => ({})) as Record<string, unknown>;
  if (body.action === "pause" || body.action === "resume" || body.action === "cancel") {
    await setRecurringFlag(
      user.id,
      id,
      body.action === "cancel" ? "is_cancelled" : "is_paused",
      body.action !== "resume",
    );
    return ok({ success: true });
  }

  const parsed = recurringSchema.partial().safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;
  await updateRecurring(user.id, id, {
    accountId: p.accountId ?? current.accountId,
    categoryId: p.categoryId === undefined ? current.categoryId : p.categoryId,
    amount: p.amount ?? current.amount,
    description: p.description ?? current.description,
    frequency: p.frequency ?? current.frequency,
    endDate: p.endDate === undefined ? current.endDate : p.endDate,
    nextRunDate: current.nextRunDate,
  });
  return ok({ success: true });
}

export async function DELETE(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!(await getRecurring(user.id, id))) return notFound("Jadwal tidak ditemukan.");
  await setRecurringFlag(user.id, id, "is_cancelled", true);
  return ok({ success: true });
}
