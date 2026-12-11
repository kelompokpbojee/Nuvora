import {
  badRequest,
  idempotencyKey,
  ok,
  requireUser,
  unauthorized,
  withIdempotency,
  zodMessage,
} from "@/lib/api";
import { getAccount, listTransfers, createTransfer } from "@/lib/db/store";
import { dayStartISO } from "@/lib/finance/dates";
import { transferSchema } from "@/lib/validators";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return ok({ transfers: await listTransfers(user.id) });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = transferSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;
  if (p.fromAccountId === p.toAccountId) {
    return badRequest("Akun sumber dan tujuan harus berbeda.");
  }
  if (!(await getAccount(user.id, p.fromAccountId)) || !(await getAccount(user.id, p.toAccountId))) {
    return badRequest("Akun tidak ditemukan.");
  }

  const key = idempotencyKey(req);
  return withIdempotency(user, "transfers.create", key, async () => {
    if (key) {
      const existing = (await listTransfers(user.id)).find(
        (t) => t.id === key || (t as unknown as { client_request_id?: string }).client_request_id === key,
      );
      if (existing) return ok({ transfer: existing }, 200);
    }
    const occurredAt =
      p.occurredAt.length === 10
        ? dayStartISO(p.occurredAt)
        : new Date(p.occurredAt).toISOString();
    if (Number.isNaN(Date.parse(occurredAt))) return badRequest("Tanggal tidak valid.");

    const transfer = await createTransfer({
      userId: user.id,
      fromAccountId: p.fromAccountId,
      toAccountId: p.toAccountId,
      amount: p.amount,
      description: p.description ?? null,
      occurredAt,
      clientRequestId: key,
    });
    return ok({ transfer }, 201);
  });
}
