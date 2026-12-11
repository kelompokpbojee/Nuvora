import { badRequest, ok, requireUser, unauthorized, zodMessage } from "@/lib/api";
import {
  getAiUsage,
  recordAiUsage,
  saveAiRequest,
} from "@/lib/db/store";
import { aiQuerySchema } from "@/lib/validators-stage5";
import { getAiConfig, currentPeriod, askModel } from "@/lib/ai/client";
import { buildAiFallback } from "@/lib/ai/fallback";
import {
  computeTotals,
  categoryBreakdown,
} from "@/lib/finance/engine";
import {
  listAccounts, listBudgets, listTransactions, listTransfers, listRefunds, listAdjustmentsForUser,
} from "@/lib/db/store";
import { currentMonthRange } from "@/lib/finance/dates";
import { formatIDR } from "@/lib/money";
import { checkRateLimit } from "@/lib/security/rate-limit";

async function buildFacts(userId: string) {
  const range = currentMonthRange();
  const [accounts, transactions, transfers, refunds, budgets, adjustments] = await Promise.all([
    listAccounts(userId), listTransactions(userId, { limit: 200 }), listTransfers(userId),
    listRefunds(userId), listBudgets(userId), listAdjustmentsForUser(userId),
  ]);
  const ledger = { accounts, transactions, transfers, refunds, adjustments };
  const totals = computeTotals(ledger);
  const periodTotals = computeTotals({
    ...ledger,
    transactions: transactions.filter((t) => t.occurredAt >= range.start && t.occurredAt <= range.end),
  });
  const top = categoryBreakdown(transactions, refunds, range)[0];
  return [
    `Periode laporan: ${range.start} sampai ${range.end} (Asia/Jakarta).`,
    `Pemasukan periode: ${periodTotals.totalIncome} Rupiah.`,
    `Pengeluaran periode: ${periodTotals.totalExpense} Rupiah.`,
    `Arus kas bersih periode: ${periodTotals.netCashFlow} Rupiah.`,
    `Total saldo tercatat: ${totals.totalBalance} Rupiah (belum diverifikasi penyedia).`,
    `Jumlah akun: ${accounts.length}. Jumlah transaksi tersimpan: ${transactions.length}.`,
    `Jumlah anggaran aktif: ${budgets.filter((b) => !b.isArchived).length}.`,
    `Kategori pengeluaran terbesar: ${top ? formatIDR(top.amount) : "tidak ada data"}.`,
    "Transfer internal tidak dihitung sebagai pemasukan/pengeluaran.",
  ].join("\n");
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = aiQuerySchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));

  const minuteLimit = checkRateLimit(`ai:${user.id}:minute`, 10, 60_000);
  if (!minuteLimit.allowed) {
    return new Response(
      JSON.stringify({ error: "Terlalu banyak pertanyaan. Tunggu sebentar." }),
      { status: 429, headers: { "Retry-After": String(Math.ceil(minuteLimit.retryAfterMs / 1000)) } },
    );
  }

  const config = getAiConfig();
  const period = currentPeriod();
  const usage = await getAiUsage(user.id, period);
  const used = usage?.requests ?? 0;
  const spent = usage?.costEstimate ?? 0;

  if (!config.configured) {
    const fallback = await buildAiFallback(user.id, parsed.data.question);
    return ok({
      ...fallback,
      status: "Integrasi Diperlukan",
      usage: { requests: used, limit: config.monthlyRequestLimit, costEstimate: spent },
    });
  }

  if (used >= config.monthlyRequestLimit || spent >= config.monthlyCostLimit) {
    const fallback = await buildAiFallback(user.id, parsed.data.question);
    return ok({
      ...fallback,
      status: "Batas penggunaan AI tercapai; memakai wawasan deterministik.",
      usage: { requests: used, limit: config.monthlyRequestLimit, costEstimate: spent },
    });
  }

  try {
    const facts = await buildFacts(user.id);
    const reply = await askModel(parsed.data.question, facts);
    const cost = Math.ceil(((reply.tokensIn + reply.tokensOut) / 1000) * 2 * 100);
    await recordAiUsage({
      userId: user.id, period,
      tokensIn: reply.tokensIn, tokensOut: reply.tokensOut, costEstimate: cost,
    });
    await saveAiRequest({
      userId: user.id,
      question: parsed.data.question,
      answer: reply.text,
      basis: facts,
    });
    return ok({
      answer: reply.text,
      basis: "Dihitung dari ringkasan data yang diotorisasi; transfer internal dan transaksi dibatalkan tidak dihitung.",
      source: "ai",
      usage: {
        requests: used + 1,
        limit: config.monthlyRequestLimit,
        costEstimate: spent + cost,
      },
    });
  } catch {
    const fallback = await buildAiFallback(user.id, parsed.data.question);
    return ok({ ...fallback, status: "AI sedang tidak tersedia; memakai wawasan deterministik." });
  }
}
