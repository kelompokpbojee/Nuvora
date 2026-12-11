import { badRequest, ok, zodMessage } from "@/lib/api";
import { loginAccount } from "@/lib/auth/provider";
import { loginSchema } from "@/lib/validators";
import { NextResponse } from "next/server";
import { checkRateLimit, clientKey } from "@/lib/security/rate-limit";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));

  const limit = checkRateLimit(clientKey(req, "login", parsed.data.email), 5, 15 * 60_000);
  if (!limit.allowed) {
    return new Response(
      JSON.stringify({ error: "Terlalu banyak percobaan masuk. Coba lagi nanti." }),
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) },
      },
    );
  }

  const result = await loginAccount(parsed.data);
  if (!result.user || result.error) {
    return NextResponse.json(
      { error: result.error ?? "Email atau kata sandi salah." },
      { status: 401 },
    );
  }
  return ok({ user: result.user });
}
