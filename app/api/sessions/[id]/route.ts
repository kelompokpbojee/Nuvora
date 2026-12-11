import { notFound, ok, requireUser, unauthorized } from "@/lib/api";
import { listSessions, revokeSession } from "@/lib/db/store";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!(await listSessions(user.id)).some((s) => s.id === id)) {
    return notFound("Sesi tidak ditemukan.");
  }
  await revokeSession(id, user.id);
  return ok({ success: true });
}
