import { badRequest, ok, requireUser, unauthorized, zodMessage } from "@/lib/api";
import {
  createImportBatch,
  getAccount,
  listAccounts,
  listCategories,
  listImportBatches,
  listTransactions,
} from "@/lib/db/store";
import { parseTransactionCsv } from "@/lib/finance/csv";
import { detectDuplicate } from "@/lib/finance/engine";
import { parseAmountToIDR } from "@/lib/money";
import { dayStartISO } from "@/lib/finance/dates";
import { importSchema } from "@/lib/validators-stage3";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return ok({ batches: await listImportBatches(user.id) });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = importSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;

  if (!(await getAccount(user.id, p.defaultAccountId))) {
    return badRequest("Akun tujuan tidak ditemukan.");
  }

  const csv = parseTransactionCsv(p.csv);
  const [accounts, categories, existing] = await Promise.all([
    listAccounts(user.id),
    listCategories(user.id),
    listTransactions(user.id, { limit: 200 }),
  ]);
  const accountMap = new Map(accounts.map((a) => [a.name.toLowerCase(), a.id]));
  const categoryMap = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));

  const valid: Array<{
    date: string; description: string; amount: number; type: "income" | "expense";
    accountId: string; categoryId: string | null; paymentMethod: string | null;
    note: string | null;
  }> = [];
  const skipped: Array<{ rowNumber: number; reason: string; raw: string }> = [...csv.errors];

  for (const row of csv.rows) {
    const f = row.fields;
    const raw = JSON.stringify(f);
    const amount = parseAmountToIDR(f.amount ?? "");
    const typeRaw = (f.type ?? "").trim().toLowerCase();
    const type = typeRaw.startsWith("pemasukan") || typeRaw === "income" ? "income"
      : typeRaw.startsWith("pengeluaran") || typeRaw === "expense" ? "expense" : null;
    const accountId = f.account ? accountMap.get(f.account.trim().toLowerCase()) : p.defaultAccountId;
    if (!amount) {
      skipped.push({ rowNumber: row.rowNumber, reason: "Nominal tidak valid.", raw });
      continue;
    }
    if (!type) {
      skipped.push({ rowNumber: row.rowNumber, reason: "Jenis harus pemasukan/pengeluaran.", raw });
      continue;
    }
    if (!f.date || Number.isNaN(Date.parse(`${f.date}T12:00:00+07:00`))) {
      skipped.push({ rowNumber: row.rowNumber, reason: "Tanggal tidak valid.", raw });
      continue;
    }
    if (!f.description) {
      skipped.push({ rowNumber: row.rowNumber, reason: "Deskripsi kosong.", raw });
      continue;
    }
    if (!accountId) {
      skipped.push({ rowNumber: row.rowNumber, reason: "Akun tidak ditemukan.", raw });
      continue;
    }
    const occurredAt = dayStartISO(f.date);
    const duplicate = detectDuplicate(existing, {
      accountId, amount, description: f.description, occurredAt,
    });
    if (duplicate) {
      skipped.push({ rowNumber: row.rowNumber, reason: `Duplikat transaksi ${duplicate.id}`, raw });
      continue;
    }
    valid.push({
      date: f.date,
      description: f.description,
      amount,
      type,
      accountId,
      categoryId: f.category ? categoryMap.get(f.category.trim().toLowerCase()) ?? null : null,
      paymentMethod: f.paymentMethod || null,
      note: f.note || null,
    });
  }

  const batch = await createImportBatch({
    userId: user.id,
    filename: p.filename,
    source: "csv",
    totalRows: csv.rows.length + csv.errors.length,
    skippedRows: skipped.length,
    errorRows: csv.errors.length,
    skipped,
  });

  return ok({
    batch,
    preview: valid,
    skipped,
    summary: { total: csv.rows.length + csv.errors.length, valid: valid.length, skipped: skipped.length },
  }, 201);
}
