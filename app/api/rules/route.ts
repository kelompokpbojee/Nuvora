import { badRequest, ok, requireUser, unauthorized, zodMessage } from "@/lib/api";
import {
  createCategoryRule,
  listCategories,
  listCategoryRules,
} from "@/lib/db/store";
import { ruleSchema } from "@/lib/validators-stage3";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const [rules, categories] = await Promise.all([
    listCategoryRules(user.id),
    listCategories(user.id),
  ]);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return ok({
    rules: rules.map((r) => ({ ...r, categoryName: names.get(r.categoryId) ?? "Kategori dihapus" })),
    categories,
  });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = ruleSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;
  const categories = await listCategories(user.id);
  if (!categories.some((c) => c.id === p.categoryId)) {
    return badRequest("Kategori tidak ditemukan.");
  }
  const rule = await createCategoryRule({
    userId: user.id,
    name: p.name,
    matchType: p.matchType,
    pattern: p.pattern,
    categoryId: p.categoryId,
    priority: p.priority,
    source: "manual",
  });
  return ok({ rule }, 201);
}
