import "server-only";

/**
 * Optional outbound alert. Only sanitized, non-financial text is sent.
 * Without NUVORA_ALERT_WEBHOOK, events stay in observability_events.
 */
export async function sendAlert(input: {
  kind: string;
  message: string;
  detail?: string | null;
}): Promise<{ sent: boolean; reason?: string }> {
  const webhook = process.env.NUVORA_ALERT_WEBHOOK;
  if (!webhook) return { sent: false, reason: "not_configured" };

  const text = `[NUVORA][${input.kind.slice(0, 40)}] ${input.message.slice(0, 300)}` +
    (input.detail ? `\n${input.detail.slice(0, 300)}` : "");

  try {
    const response = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(5000),
    });
    return { sent: response.ok, reason: response.ok ? undefined : `http_${response.status}` };
  } catch {
    return { sent: false, reason: "network_error" };
  }
}
