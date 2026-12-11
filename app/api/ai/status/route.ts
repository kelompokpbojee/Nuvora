import { ok, requireUser, unauthorized } from "@/lib/api";
import { getAiConfig, currentPeriod } from "@/lib/ai/client";
import { getAiUsage, listAiRequests } from "@/lib/db/store";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const config = getAiConfig();
  const usage = await getAiUsage(user.id, currentPeriod());
  return ok({
    configured: config.configured,
    status: config.configured ? "Tersedia" : "Integrasi Diperlukan",
    monthlyRequestLimit: config.monthlyRequestLimit,
    monthlyCostLimit: config.monthlyCostLimit,
    usage: {
      requests: usage?.requests ?? 0,
      tokensIn: usage?.tokensIn ?? 0,
      tokensOut: usage?.tokensOut ?? 0,
      costEstimate: usage?.costEstimate ?? 0,
    },
    history: (await listAiRequests(user.id, 10)).map((r) => ({
      id: r.id, question: String(r.question).slice(0, 120), createdAt: r.created_at,
    })),
  });
}
