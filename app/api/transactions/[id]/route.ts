import {
  badRequest,
  conflict,
  notFound,
  ok,
  requireUser,
  unauthorized,
  zodMessage,
} from "@/lib/api";
import {
  getTransaction,
  createCategoryRule,
  listStatusHistory,
  setTransactionStatus,
  updateTransaction,
} from "@/lib/db/store";
import { validateStatusTransition } from "@/lib/finance/engine";
import { dayStartISO } from "@/lib/finance/dates";
import { transactionSchema } from "@/lib/validators";
import type { TxStatus } from "@/types/domain";
import { NextResponse } from "next/server";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const transaction = await getTransaction(user.id, id);
  if (!transaction) return notFound("Transaksi tidak ditemukan.");
  return ok({
    transaction,
    statusHistory: await listStatusHistory(user.id, id),
  });
}

export async function PATCH(req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const current = await getTransaction(user.id, id);
  if (!current) return notFound("Transaksi tidak ditemukan.");

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return badRequest("Data tidak valid.");
  const b = body as Record<string, unknown>;

  if (typeof b.status === "string") {
    const to = b.status as TxStatus;
    const check = validateStatusTransition(current.status, to);
    if (!check.ok) return conflict(check.reason ?? "Transisi status tidak valid.");
    if (to === "cancelled" && typeof b.reason !== "string") {
      return badRequest("Alasan pembatalan wajib diisi.");
    }
    const updated = await setTransactionStatus(
      user.id,
      id,
      to,
      typeof b.reason === "string" ? b.reason : "Perubahan status",
    );
    return ok({ transaction: updated });
  }

  const expected = typeof b.expectedVersion === "number" ? b.expectedVersion : null;
  if (expected !== null && expected !== current.version) {
    return NextResponse.json(
      {
        error: "Transaksi telah berubah di perangkat lain.",
        conflict: true,
        server: current,
      },
      { status: 409 },
    );
  }

  const parsed = transactionSchema.partial().safeParse({
    accountId: b.accountId ?? current.accountId,
    categoryId: b.categoryId === undefined ? current.categoryId : b.categoryId,
    type: b.type ?? current.type,
    amount:
      b.amount === undefined
        ? String(current.amount)
        : typeof b.amount === "string"
          ? b.amount
          : String(b.amount),
    description: b.description ?? current.description,
    occurredAt: b.occurredAt ?? current.occurredAt,
    paymentMethod:
      b.paymentMethod === undefined ? current.paymentMethod : b.paymentMethod,
    note: b.note === undefined ? current.note : b.note,
  });
  if (!parsed.success) return badRequest(zodMessage(parsed.error));

  const p = parsed.data;
  const occurredAt =
    p.occurredAt && p.occurredAt.length === 10
      ? dayStartISO(p.occurredAt)
      : p.occurredAt
        ? new Date(p.occurredAt).toISOString()
        : current.occurredAt;
  if (p.type && p.type !== current.type) {
    return badRequest("Jenis transaksi tidak dapat diubah. Buat transaksi baru sebagai gantinya.");
  }

  const newCategoryId = p.categoryId === undefined ? current.categoryId : p.categoryId;
  if (b.createRule === true && newCategoryId && newCategoryId !== current.categoryId) {
    await createCategoryRule({
      userId: user.id,
      name: `Koreksi: ${current.description.slice(0, 40)}`,
      matchType: "contains",
      pattern: current.description,
      categoryId: newCategoryId,
      priority: 50,
      source: "user_correction",
    });
  }

  const transaction = await updateTransaction(user.id, id, {
    accountId: p.accountId ?? current.accountId,
    categoryId: newCategoryId,
    amount: p.amount ?? current.amount,
    description: p.description ?? current.description,
    paymentMethod:
      p.paymentMethod === undefined ? current.paymentMethod : p.paymentMethod,
    note: p.note === undefined ? current.note : p.note,
    occurredAt,
    version: current.version + 1,
  });
  return ok({ transaction });
}
