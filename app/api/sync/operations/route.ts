import { ok, requireUser, unauthorized } from "@/lib/api";
import { listSyncOperations } from "@/lib/db/store";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return ok({ operations: await listSyncOperations(user.id) });
}
