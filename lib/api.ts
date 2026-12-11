import "server-only";

import { NextResponse } from "next/server";
import { getCurrentUser, type CurrentUser } from "@/lib/auth/session";
import {
  getIdempotentResult,
  saveIdempotentResult,
} from "@/lib/db/store";

export function badRequest(message: string, details?: unknown) {
  return NextResponse.json(
    { error: message, ...(details ? { details } : {}) },
    { status: 400 },
  );
}

export function unauthorized() {
  return NextResponse.json({ error: "Sesi tidak valid. Silakan masuk kembali." }, { status: 401 });
}

export function notFound(message = "Data tidak ditemukan.") {
  return NextResponse.json({ error: message }, { status: 404 });
}

export function conflict(message: string) {
  return NextResponse.json({ error: message }, { status: 409 });
}

export function serverError(message = "Terjadi kesalahan. Silakan coba lagi.") {
  return NextResponse.json({ error: message }, { status: 500 });
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export async function requireUser(): Promise<CurrentUser | null> {
  return getCurrentUser();
}

export function idempotencyKey(req: Request): string | null {
  return req.headers.get("idempotency-key")?.trim() || null;
}

/**
 * Execute a mutating handler with an idempotency key.
 * Replays the stored response for a repeated key instead of writing twice.
 */
export async function withIdempotency<T>(
  user: CurrentUser,
  endpoint: string,
  key: string | null,
  handler: () => Promise<NextResponse>,
): Promise<NextResponse> {
  if (!key) return handler();
  const cached = (await getIdempotentResult(user.id, key, endpoint)) as
    | { result: unknown; status: number }
    | undefined;
  if (cached && typeof cached === "object" && "result" in cached) {
    return NextResponse.json(cached.result, { status: cached.status });
  }
  const response = await handler();
  let result: unknown = null;
  try {
    result = await response.clone().json();
  } catch {
    result = null;
  }
  await saveIdempotentResult(user.id, key, endpoint, {
    result,
    status: response.status,
  });
  return response;
}

/** Extract a safe, user-facing message from Zod errors. */
export function zodMessage(error: { issues?: Array<{ message?: string }> }): string {
  return error.issues?.[0]?.message ?? "Data tidak valid.";
}
