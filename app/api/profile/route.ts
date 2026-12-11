import { ok, requireUser, unauthorized } from "@/lib/api";
import {
  getProfile,
  getUserById,
  listSessions,
  setBalanceHidden,
  updateProfile,
} from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth/session";
import { isSupabase } from "@/lib/db/driver";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const current = await getCurrentUser();
  const dbUser = isSupabase() ? null : await getUserById(user.id);
  const profile = await getProfile(user.id);
  return ok({
    user: {
      id: user.id,
      email: dbUser?.email ?? current?.email ?? "",
      fullName: profile.displayName ?? dbUser?.full_name ?? current?.fullName ?? null,
      onboarded: profile.onboarded,
      balanceHidden: profile.balanceHidden,
      financialGoal: profile.financialGoal,
      timezone: dbUser?.timezone ?? "Asia/Jakarta",
      currency: dbUser?.currency ?? "IDR",
    },
    sessions: await listSessions(user.id),
  });
}

export async function PATCH(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({})) as Record<string, unknown>;
  if (typeof body.displayName === "string" || typeof body.financialGoal === "string" || body.financialGoal === null) {
    await updateProfile(user.id, {
      ...(typeof body.displayName === "string" ? { displayName: body.displayName.trim().slice(0, 80) } : {}),
      ...(typeof body.financialGoal === "string" || body.financialGoal === null
        ? { financialGoal: typeof body.financialGoal === "string" ? body.financialGoal.trim().slice(0, 120) : null }
        : {}),
    });
  }
  if (typeof body.balanceHidden === "boolean") {
    await setBalanceHidden(user.id, body.balanceHidden);
  }
  return ok({ preferences: await getProfile(user.id) });
}
