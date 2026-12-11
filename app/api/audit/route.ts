import { ok, requireUser, unauthorized } from "@/lib/api";
import { listAudit } from "@/lib/db/store";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return ok({ audit: await listAudit(user.id, 100) });
}
