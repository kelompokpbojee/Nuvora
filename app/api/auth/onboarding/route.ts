import { badRequest, ok, unauthorized, zodMessage } from "@/lib/api";
import { requireUser } from "@/lib/api";
import { completeOnboarding } from "@/lib/db/store";
import { onboardingSchema } from "@/lib/validators";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const parsed = onboardingSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  await completeOnboarding(user.id, parsed.data.goal ?? null);
  return ok({ success: true });
}
