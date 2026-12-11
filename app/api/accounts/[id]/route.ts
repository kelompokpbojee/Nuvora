import { badRequest, notFound, ok, requireUser, unauthorized, zodMessage } from "@/lib/api";
import { archiveAccount, getAccount, updateAccount } from "@/lib/db/store";
import { accountSchema } from "@/lib/validators";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const account = await getAccount(user.id, id);
  if (!account) return notFound("Akun tidak ditemukan.");
  return ok({ account });
}

export async function PATCH(req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const existing = await getAccount(user.id, id);
  if (!existing) return notFound("Akun tidak ditemukan.");
  const body = await req.json().catch(() => null);
  const parsed = accountSchema.partial().safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;
  const account = await updateAccount(user.id, id, {
    name: p.name ?? existing.name,
    type: p.type ?? existing.type,
    institution: p.institution === undefined ? existing.institution : p.institution,
    note: p.note === undefined ? existing.note : p.note,
  });
  return ok({ account });
}

export async function DELETE(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!(await getAccount(user.id, id))) return notFound("Akun tidak ditemukan.");
  await archiveAccount(user.id, id);
  return ok({ success: true });
}
