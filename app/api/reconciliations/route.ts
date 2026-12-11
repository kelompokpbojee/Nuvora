import {
  badRequest,
  ok,
  requireUser,
  unauthorized,
  zodMessage,
} from "@/lib/api";
import {
  createReconciliation,
  getAccount,
  listAccounts,
  listAdjustmentsForUser,
  listReconciliations,
  listRefunds,
  listTransactions,
  listTransfers,
} from "@/lib/db/store";
import { computeAccountBalances } from "@/lib/finance/engine";
import { reconciliationSchema } from "@/lib/validators";

async function ledgerFor(userId: string) {
  const [accounts, transactions, transfers, refunds, adjustments] = await Promise.all([
    listAccounts(userId),
    listTransactions(userId, { limit: 200 }),
    listTransfers(userId),
    listRefunds(userId),
    listAdjustmentsForUser(userId),
  ]);
  return { accounts, transactions, transfers, refunds, adjustments };
}

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  return ok({ reconciliations: await listReconciliations(user.id) });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = reconciliationSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  const p = parsed.data;
  if (!(await getAccount(user.id, p.accountId))) return badRequest("Akun tidak ditemukan.");

  const balances = computeAccountBalances(await ledgerFor(user.id));
  const recorded = balances.get(p.accountId)?.balance ?? 0;
  const difference = p.externalBalance - recorded;

  const reconciliation = await createReconciliation({
    userId: user.id,
    accountId: p.accountId,
    recordedBalance: recorded,
    externalBalance: p.externalBalance,
    difference,
    note: p.note ?? null,
    adjustmentAmount: difference,
    adjustmentReason: p.adjustmentReason,
  });
  return ok({ reconciliation }, 201);
}
