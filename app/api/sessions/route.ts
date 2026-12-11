import { ok, requireUser, unauthorized } from "@/lib/api";
import { listSessions, revokeAllSessions } from "@/lib/db/store";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return ok({ sessions: await listSessions(user.id) });
}

export async function DELETE() {
  const user = await requireUser();
  if (!user) return unauthorized();
  await revokeAllSessions(user.id);
  return ok({ success: true });
}
