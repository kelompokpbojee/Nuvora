import { ok } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { appendObservability } from "@/lib/db/store";
import { sendAlert } from "@/lib/ops/alert";

/** Privacy-safe client error reporting: no amounts, descriptions or balances. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({})) as {
    kind?: string; message?: string; detail?: string;
  };
  const kind = typeof body.kind === "string" ? body.kind.slice(0, 40) : "client_error";
  const message = (typeof body.message === "string" ? body.message : "Error tidak diketahui")
    .slice(0, 300)
    .replace(/\b\d{4,}\b/g, "[number]");
  const user = await getCurrentUser();
  const detail = typeof body.detail === "string" ? body.detail.slice(0, 500) : null;
  await appendObservability({
    userId: user?.id ?? null,
    kind,
    message,
    detail,
  });
  const alert = await sendAlert({ kind, message, detail });
  return ok({ success: true, alerted: alert.sent });
}
