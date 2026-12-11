import { notFound, ok, requireUser, unauthorized } from "@/lib/api";
import {
  deleteCategoryRule,
  listCategoryRules,
  setCategoryRuleActive,
} from "@/lib/db/store";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const rules = await listCategoryRules(user.id);
  if (!rules.some((r) => r.id === id)) return notFound("Aturan tidak ditemukan.");
  const body = await req.json().catch(() => ({})) as { isActive?: boolean };
  if (typeof body.isActive !== "boolean") {
    return new Response(JSON.stringify({ error: "isActive wajib berupa boolean." }), { status: 400 });
  }
  await setCategoryRuleActive(user.id, id, body.isActive);
  return ok({ success: true });
}

export async function DELETE(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const rules = await listCategoryRules(user.id);
  if (!rules.some((r) => r.id === id)) return notFound("Aturan tidak ditemukan.");
  await deleteCategoryRule(user.id, id);
  return ok({ success: true });
}
