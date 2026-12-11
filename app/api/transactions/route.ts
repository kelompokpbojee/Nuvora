import { badRequest, idempotencyKey, ok, requireUser, unauthorized, withIdempotency, zodMessage } from "@/lib/api";
import {
  detectDuplicate,
  validateStatusTransition,
} from "@/lib/finance/engine";
import { dayEndISO, dayStartISO } from "@/lib/finance/dates";
import {
  getTransactionByClientRequest,
  insertTransaction,
  listCategoryRules,
  listTransactions,
} from "@/lib/db/store";
import { suggestCategory } from "@/lib/finance/rules";
import { transactionSchema } from "@/lib/validators";
import { conflict } from "@/lib/api";
import type { TxStatus } from "@/types/domain";

export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const url = new URL(req.url);
  const today = new Date().toISOString().slice(0, 10);
  const transactions = await listTransactions(user.id, {
    accountId: url.searchParams.get("accountId") ?? undefined,
    categoryId: url.searchParams.get("categoryId") ?? undefined,
    type: (url.searchParams.get("type") as "income" | "expense") ?? undefined,
    status: (url.searchParams.get("status") as TxStatus) ?? undefined,
    fromDate: url.searchParams.get("from")
      ? dayStartISO(url.searchParams.get("from")!)
      : undefined,
    toDate: url.searchParams.get("to")
      ? dayEndISO(url.searchParams.get("to")!)
      : undefined,
    search: url.searchParams.get("search") ?? undefined,
    sort: (url.searchParams.get("sort") as "newest" | "oldest" | "amount_desc" | "amount_asc") ?? undefined,
    limit: Number(url.searchParams.get("limit") ?? 100),
    offset: Number(url.searchParams.get("offset") ?? 0),
  });
  return ok({ transactions, period: today });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = transactionSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const key = idempotencyKey(req);

  return withIdempotency(user, "transactions.create", key, async () => {
    if (key) {
      const existing = await getTransactionByClientRequest(user.id, key);
      if (existing) return ok({ transaction: existing }, 200);
    }

    const input = parsed.data;
    const occurredAt = input.occurredAt.length === 10
      ? dayStartISO(input.occurredAt)
      : new Date(input.occurredAt).toISOString();
    if (Number.isNaN(Date.parse(occurredAt))) {
      return badRequest("Tanggal transaksi tidak valid.");
    }

    // Duplicate detection only for user-created records, not replays.
    const recent = await listTransactions(user.id, { limit: 200 });
    const duplicate = detectDuplicate(recent, {
      accountId: input.accountId,
      amount: input.amount,
      description: input.description,
      occurredAt,
    });
    if (duplicate) {
      return conflict(
        `Transaksi serupa sudah ada: "${duplicate.description}" (${duplicate.id}).`,
      );
    }

    const rules = await listCategoryRules(user.id);
    const suggestion = input.categoryId ? null : suggestCategory(rules, input.description);

    const transaction = await insertTransaction({
      userId: user.id,
      accountId: input.accountId,
      categoryId: input.categoryId ?? suggestion?.categoryId ?? null,
      type: input.type,
      amount: input.amount,
      description: input.description,
      paymentMethod: input.paymentMethod ?? null,
      note: input.note ?? null,
      occurredAt,
      status: input.status as TxStatus,
      clientRequestId: key,
    });
    return ok({ transaction, suggestion }, 201);
  });
}
