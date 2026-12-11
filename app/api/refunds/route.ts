import {
  badRequest,
  conflict,
  idempotencyKey,
  ok,
  requireUser,
  unauthorized,
  withIdempotency,
  zodMessage,
} from "@/lib/api";
import {
  createRefund,
  getRefundByClientRequest,
  getTransaction,
  listRefunds,
} from "@/lib/db/store";
import { validateRefund } from "@/lib/finance/engine";
import { refundSchema } from "@/lib/validators";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return ok({ refunds: await listRefunds(user.id) });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = refundSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;
  const original = await getTransaction(user.id, p.originalTxId);
  if (!original) return badRequest("Transaksi asli tidak ditemukan.");

  const key = idempotencyKey(req);
  return withIdempotency(user, "refunds.create", key, async () => {
    if (key) {
      const existing = await getRefundByClientRequest(user.id, key);
      if (existing) return ok({ refund: existing }, 200);
    }
    const check = validateRefund({
      original,
      existingRefunds: await listRefunds(user.id),
      amount: p.amount,
    });
    if (!check.ok) return conflict(check.reason ?? "Pengembalian tidak valid.");

    const refund = await createRefund({
      userId: user.id,
      originalTxId: p.originalTxId,
      amount: p.amount,
      reason: p.reason,
      reference: p.reference ?? null,
      source: "manual",
      occurredAt: new Date().toISOString(),
      clientRequestId: key,
    });
    return ok({ refund }, 201);
  });
}
