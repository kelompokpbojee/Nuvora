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
  completeImportBatch,
  getAccount,
  getImportBatch,
  insertTransaction,
  listTransactions,
  appendAudit,
} from "@/lib/db/store";
import { detectDuplicate } from "@/lib/finance/engine";
import { dayStartISO } from "@/lib/finance/dates";
import { importCommitSchema } from "@/lib/validators-stage3";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  const batch = await getImportBatch(user.id, id);
  if (!batch) return badRequest("Kelompok impor tidak ditemukan.");
  if (batch.status !== "preview") return conflict("Kelompok impor ini sudah diproses atau dicabut.");

  const body = await req.json().catch(() => null);
  const parsed = importCommitSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));

  return withIdempotency(user, `imports.commit:${id}`, idempotencyKey(req), async () => {
    const existing = await listTransactions(user.id, { limit: 200 });
    let imported = 0;
    let skipped = 0;
    for (const row of parsed.data.rows) {
      if (!(await getAccount(user.id, row.accountId))) { skipped++; continue; }
      const occurredAt = dayStartISO(row.date);
      const duplicate = detectDuplicate(existing, {
        accountId: row.accountId, amount: row.amount,
        description: row.description, occurredAt,
      });
      if (duplicate) { skipped++; continue; }
      const created = await insertTransaction({
        userId: user.id,
        accountId: row.accountId,
        categoryId: row.categoryId ?? null,
        type: row.type,
        amount: row.amount,
        description: row.description,
        paymentMethod: row.paymentMethod ?? null,
        note: row.note ?? null,
        occurredAt,
        status: "completed",
        clientRequestId: `import:${id}:${row.date}:${row.description}:${row.amount}`,
      });
      existing.push(created);
      imported++;
    }
    await completeImportBatch(user.id, id, imported, skipped, 0);
    await appendAudit({
      userId: user.id,
      entityType: "import",
      entityId: id,
      action: "completed",
      summary: `Impor ${batch.filename}: ${imported} transaksi, ${skipped} dilewati`,
    });
    return ok({ imported, skipped });
  });
}
