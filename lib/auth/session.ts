import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { isSupabase } from "@/lib/db/driver";
import {
  createSession,
  getProfile,
  getSessionByTokenHash,
  getUserById,
  revokeAllSessions,
  touchSession,
} from "@/lib/db/store";

export const SESSION_COOKIE = "nuvora_session";
const SESSION_DAYS = 30;

export function makeToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export interface CurrentUser {
  id: string;
  email: string;
  fullName: string | null;
  onboarded: boolean;
}

/* ------------------------------------------------------------- Supabase */

async function supabaseCurrentUser(): Promise<CurrentUser | null> {
  const { getSupabaseUserClient } = await import("@/lib/db/supabase/client");
  const supabase = await getSupabaseUserClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const profile = await getProfile(data.user.id);
  return {
    id: data.user.id,
    email: data.user.email ?? "",
    fullName: (data.user.user_metadata?.full_name as string | undefined) ?? null,
    onboarded: profile.onboarded,
  };
}

async function supabaseEndSession(): Promise<void> {
  const { getSupabaseUserClient } = await import("@/lib/db/supabase/client");
  const supabase = await getSupabaseUserClient();
  await supabase.auth.signOut();
}

/* ---------------------------------------------------------------- local */

async function localStartSession(userId: string, deviceName: string | null) {
  const token = makeToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await createSession({
    userId,
    tokenHash: hashToken(token),
    deviceName,
    expiresAt: expiresAt.toISOString(),
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

async function localEndSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const session = await getSessionByTokenHash(hashToken(token));
    if (session) await revokeAllSessions(session.user_id);
  }
  store.delete(SESSION_COOKIE);
}

async function localCurrentUser(): Promise<CurrentUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await getSessionByTokenHash(hashToken(token));
  if (!session || session.revoked_at) return null;
  if (Date.parse(session.expires_at) <= Date.now()) return null;

  const user = await getUserById(session.user_id);
  if (!user) return null;

  await touchSession(session.id);
  const profile = await getProfile(user.id);
  return {
    id: user.id,
    email: user.email,
    fullName: user.full_name,
    onboarded: profile.onboarded,
  };
}

/* ------------------------------------------------------------ exported */

export async function startSession(
  userId: string,
  deviceName: string | null = null,
): Promise<void> {
  if (isSupabase()) return; // Supabase Auth menulis cookie melalui @supabase/ssr.
  return localStartSession(userId, deviceName);
}

export async function endSession(): Promise<void> {
  if (isSupabase()) return supabaseEndSession();
  return localEndSession();
}

export async function getCurrentUser(): Promise<CurrentUser | null> {
  return isSupabase() ? supabaseCurrentUser() : localCurrentUser();
}
