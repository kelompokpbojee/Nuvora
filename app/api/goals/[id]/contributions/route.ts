import { badRequest, notFound, ok, requireUser, unauthorized, zodMessage } from "@/lib/api";
import {
  addSavingsContribution,
  getSavingsGoal,
  listSavingsContributions,
} from "@/lib/db/store";
import { contributionSchema } from "@/lib/validators-stage5";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!(await getSavingsGoal(user.id, id))) return notFound("Target tidak ditemukan.");
  return ok({ contributions: await listSavingsContributions(user.id, id) });
}

export async function POST(req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!(await getSavingsGoal(user.id, id))) return notFound("Target tidak ditemukan.");
  const body = await req.json().catch(() => null);
  const parsed = contributionSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const contribution = await addSavingsContribution({
    userId: user.id,
    goalId: id,
    amount: parsed.data.amount,
    note: parsed.data.note ?? null,
    kind: parsed.data.kind ?? "tracked",
  });
  return ok({ contribution }, 201);
}
