import { ok, requireUser, unauthorized } from "@/lib/api";
import { detectDuplicate } from "@/lib/finance/engine";
import {
  getTransaction,
  insertTransaction,
  listTransactions,
  recordSyncOperation,
  getSyncOperation,
  updateTransaction,
} from "@/lib/db/store";
import { transactionSchema } from "@/lib/validators";
import { dayStartISO } from "@/lib/finance/dates";
import { z } from "zod";
import { checkRateLimit } from "@/lib/security/rate-limit";

const operationSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("transaction.create"),
    clientId: z.string().min(1).max(100),
    payload: transactionSchema,
  }),
  z.object({
    kind: z.literal("transaction.update"),
    clientId: z.string().min(1).max(100),
    id: z.string().min(1),
    expectedVersion: z.number().int().positive(),
    payload: transactionSchema.partial(),
  }),
]);

const bodySchema = z.object({ operations: z.array(operationSchema).max(50) });

export interface SyncResult {
  clientId: string;
  status: "synced" | "conflict" | "failed" | "cached";
  id?: string;
  server?: unknown;
  error?: string;
}

/** Replay offline operations with server-side idempotency and version checks. */
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const limit = checkRateLimit(`sync:${user.id}`, 60, 60_000);
  if (!limit.allowed) {
    return new Response(
      JSON.stringify({ error: "Terlalu banyak permintaan sinkronisasi." }),
      { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } },
    );
  }
  const body = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return ok({ results: [], error: "Operasi tidak valid.", serverTime: new Date().toISOString() }, 400);
  }

  const results: SyncResult[] = [];
  for (const op of parsed.data.operations) {
    const seen = await getSyncOperation(user.id, op.clientId);
    if (seen?.status === "synced") {
      const cached = seen.resultJson ? JSON.parse(seen.resultJson) : null;
      results.push({ clientId: op.clientId, status: "cached", id: cached?.id });
      continue;
    }

    try {
      if (op.kind === "transaction.create") {
        const input = op.payload;
        const occurredAt = input.occurredAt.length === 10
          ? dayStartISO(input.occurredAt)
          : new Date(input.occurredAt).toISOString();
        const recent = await listTransactions(user.id, { limit: 200 });
        const duplicate = detectDuplicate(recent, {
          accountId: input.accountId, amount: input.amount,
          description: input.description, occurredAt,
        });
        if (duplicate) {
          await recordSyncOperation({
            userId: user.id, clientId: op.clientId, kind: op.kind,
            status: "conflict", resultJson: JSON.stringify({ id: duplicate.id }),
            attempts: (seen?.attempts ?? 0) + 1,
          });
          results.push({ clientId: op.clientId, status: "conflict", id: duplicate.id, error: "Transaksi serupa sudah ada." });
          continue;
        }
        const tx = await insertTransaction({
          userId: user.id,
          accountId: input.accountId,
          categoryId: input.categoryId ?? null,
          type: input.type,
          amount: input.amount,
          description: input.description,
          paymentMethod: input.paymentMethod ?? null,
          note: input.note ?? null,
          occurredAt,
          status: input.status,
          clientRequestId: op.clientId,
        });
        await recordSyncOperation({
          userId: user.id, clientId: op.clientId, kind: op.kind,
          status: "synced", resultJson: JSON.stringify({ id: tx.id }),
          attempts: (seen?.attempts ?? 0) + 1,
        });
        results.push({ clientId: op.clientId, status: "synced", id: tx.id });
      } else {
        const current = await getTransaction(user.id, op.id);
        if (!current) {
          await recordSyncOperation({
            userId: user.id, clientId: op.clientId, kind: op.kind,
            status: "failed", attempts: (seen?.attempts ?? 0) + 1,
          });
          results.push({ clientId: op.clientId, status: "failed", error: "Transaksi tidak ditemukan." });
          continue;
        }
        if (current.version !== op.expectedVersion) {
          await recordSyncOperation({
            userId: user.id, clientId: op.clientId, kind: op.kind,
            status: "conflict", resultJson: JSON.stringify(current),
            attempts: (seen?.attempts ?? 0) + 1,
          });
          results.push({ clientId: op.clientId, status: "conflict", server: current, error: "Versi server berbeda." });
          continue;
        }
        const p = op.payload;
        const occurredAt = p.occurredAt
          ? (p.occurredAt.length === 10 ? dayStartISO(p.occurredAt) : new Date(p.occurredAt).toISOString())
          : current.occurredAt;
        await updateTransaction(user.id, op.id, {
          accountId: p.accountId ?? current.accountId,
          categoryId: p.categoryId === undefined ? current.categoryId : p.categoryId,
          amount: p.amount ?? current.amount,
          description: p.description ?? current.description,
          paymentMethod: p.paymentMethod === undefined ? current.paymentMethod : p.paymentMethod,
          note: p.note === undefined ? current.note : p.note,
          occurredAt,
          version: current.version + 1,
        });
        await recordSyncOperation({
          userId: user.id, clientId: op.clientId, kind: op.kind,
          status: "synced", resultJson: JSON.stringify({ id: op.id }),
          attempts: (seen?.attempts ?? 0) + 1,
        });
        results.push({ clientId: op.clientId, status: "synced", id: op.id });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Gagal menyinkronisasi.";
      await recordSyncOperation({
        userId: user.id, clientId: op.clientId, kind: op.kind,
        status: "failed", attempts: (seen?.attempts ?? 0) + 1,
      }).catch(() => undefined);
      results.push({ clientId: op.clientId, status: "failed", error: message });
    }
  }

  return ok({ results, serverTime: new Date().toISOString() });
}
