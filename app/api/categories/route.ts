import { ok, requireUser, unauthorized } from "@/lib/api";
import { listCategories } from "@/lib/db/store";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return ok({ categories: await listCategories(user.id) });
}
