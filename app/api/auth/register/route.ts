import { badRequest, ok, zodMessage } from "@/lib/api";
import { registerAccount } from "@/lib/auth/provider";
import { isStrongPassword } from "@/lib/auth/password";
import { registerSchema } from "@/lib/validators";
import { NextResponse } from "next/server";
import { checkRateLimit, clientKey } from "@/lib/security/rate-limit";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));
  if (!isStrongPassword(parsed.data.password)) {
    return badRequest("Kata sandi harus minimal 8 karakter, mengandung huruf dan angka.");
  }

  const limit = checkRateLimit(clientKey(req, "register", parsed.data.email), 8, 60 * 60_000);
  if (!limit.allowed) {
    return new Response(
      JSON.stringify({ error: "Terlalu banyak pendaftaran dari perangkat ini. Coba lagi nanti." }),
      { status: 429, headers: { "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)) } },
    );
  }

  const result = await registerAccount({
    email: parsed.data.email,
    password: parsed.data.password,
    fullName: parsed.data.fullName,
  });
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 409 });
  }
  return ok({ user: result.user }, 201);
}
