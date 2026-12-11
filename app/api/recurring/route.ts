import { badRequest, ok, requireUser, unauthorized, zodMessage } from "@/lib/api";
import {
  createRecurring,
  getAccount,
  listCategories,
  listExecutionLogs,
  listRecurring,
} from "@/lib/db/store";
import { recurringSchema } from "@/lib/validators-stage3";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const [items, logs, categories] = await Promise.all([
    listRecurring(user.id),
    listExecutionLogs(user.id),
    listCategories(user.id),
  ]);
  const names = new Map(categories.map((c) => [c.id, c.name]));
  return ok({
    recurring: items.map((r) => ({ ...r, categoryName: r.categoryId ? names.get(r.categoryId) ?? "-" : "-" })),
    logs,
  });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = recurringSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;
  if (!(await getAccount(user.id, p.accountId))) return badRequest("Akun tidak ditemukan.");
  if (p.endDate && p.endDate < p.startDate) return badRequest("Tanggal akhir harus setelah tanggal mulai.");

  const item = await createRecurring({
    userId: user.id,
    accountId: p.accountId,
    categoryId: p.categoryId ?? null,
    type: p.type,
    amount: p.amount,
    description: p.description,
    frequency: p.frequency,
    startDate: p.startDate,
    endDate: p.endDate ?? null,
    nextRunDate: p.startDate,
  });
  return ok({ recurring: item }, 201);
}
