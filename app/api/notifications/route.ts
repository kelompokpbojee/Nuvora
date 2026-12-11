import { ok, requireUser, unauthorized } from "@/lib/api";
import { getNotifications, markNotificationsRead } from "@/lib/db/aux-store";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return ok({ notifications: await getNotifications(user.id) });
}

export async function PATCH(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({})) as { id?: string };
  await markNotificationsRead(user.id, body.id);
  return ok({ success: true });
}
