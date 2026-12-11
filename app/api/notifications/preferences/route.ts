import { ok, requireUser, unauthorized } from "@/lib/api";
import {
  getNotificationPreferences,
  updateNotificationPreferences,
} from "@/lib/db/store";
import { notificationPreferencesSchema } from "@/lib/validators-stage5";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return ok({ preferences: await getNotificationPreferences(user.id) });
}

export async function PATCH(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const parsed = notificationPreferencesSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(JSON.stringify({ error: "Preferensi tidak valid." }), { status: 400 });
  }
  await updateNotificationPreferences(user.id, parsed.data);
  return ok({ preferences: await getNotificationPreferences(user.id) });
}
