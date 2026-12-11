import { badRequest, ok, requireUser, unauthorized, zodMessage } from "@/lib/api";
import {
  createSavingsGoal,
  listSavingsContributions,
  listSavingsGoals,
} from "@/lib/db/store";
import { computeGoalProgress } from "@/lib/finance/goals";
import { goalSchema } from "@/lib/validators-stage5";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const [goals, contributions] = await Promise.all([
    listSavingsGoals(user.id),
    listSavingsContributions(user.id),
  ]);
  return ok({
    goals: goals.map((g) => ({
      ...g,
      progress: computeGoalProgress(g, contributions.filter((c) => c.goalId === g.id)),
    })),
  });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = goalSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const goal = await createSavingsGoal({
    userId: user.id,
    name: parsed.data.name,
    targetAmount: parsed.data.targetAmount,
    targetDate: parsed.data.targetDate ?? null,
  });
  return ok({ goal }, 201);
}
