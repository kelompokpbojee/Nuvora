import { badRequest, notFound, ok, requireUser, unauthorized, zodMessage } from "@/lib/api";
import {
  archiveSavingsGoal,
  getSavingsGoal,
  listSavingsContributions,
  updateSavingsGoal,
} from "@/lib/db/store";
import { computeGoalProgress } from "@/lib/finance/goals";
import { goalSchema } from "@/lib/validators-stage5";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const goal = await getSavingsGoal(user.id, id);
  if (!goal) return notFound("Target tidak ditemukan.");
  const contributions = await listSavingsContributions(user.id, id);
  return ok({ goal, contributions, progress: computeGoalProgress(goal, contributions) });
}

export async function PATCH(req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const current = await getSavingsGoal(user.id, id);
  if (!current) return notFound("Target tidak ditemukan.");
  const body = await req.json().catch(() => null);
  const parsed = goalSchema.partial().safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;

  // targetAmount is parsed as an integer; re-send it as a string for validation merge.
  await updateSavingsGoal(user.id, id, {
    name: p.name ?? current.name,
    targetAmount: p.targetAmount ?? current.targetAmount,
    targetDate: p.targetDate === undefined ? current.targetDate : p.targetDate,
  });
  return ok({ success: true });
}

export async function DELETE(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!(await getSavingsGoal(user.id, id))) return notFound("Target tidak ditemukan.");
  await archiveSavingsGoal(user.id, id);
  return ok({ success: true });
}
