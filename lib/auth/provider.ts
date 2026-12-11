import { isSupabase } from "@/lib/db/driver";
import { createUser, getUserByEmail } from "@/lib/db/store";
import { hashPassword } from "@/lib/auth/password";
import { startSession } from "@/lib/auth/session";
import type { CurrentUser } from "@/lib/auth/session";

/**
 * Registration and login entry points, driver-aware.
 * Supabase Auth handles credentials server-side; no password ever reaches
 * our own database in that mode.
 */
export async function registerAccount(input: {
  email: string;
  password: string;
  fullName: string;
}): Promise<{ user: CurrentUser; error?: string }> {
  if (isSupabase()) {
    const { getSupabaseUserClient } = await import("@/lib/db/supabase/client");
    const supabase = await getSupabaseUserClient();
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: { data: { full_name: input.fullName } },
    });
    if (error) return { user: null as unknown as CurrentUser, error: error.message };
    if (!data.user) {
      return { user: null as unknown as CurrentUser, error: "Gagal membuat akun." };
    }
    if (!data.session) {
      return {
        user: null as unknown as CurrentUser,
        error: "Akun dibuat. Silakan konfirmasi email, lalu masuk kembali.",
      };
    }
    return {
      user: {
        id: data.user.id,
        email: data.user.email ?? input.email,
        fullName: input.fullName,
        onboarded: false,
      },
    };
  }

  if (await getUserByEmail(input.email)) {
    return { user: null as unknown as CurrentUser, error: "Email ini sudah terdaftar." };
  }
  const passwordHash = await hashPassword(input.password);
  const user = await createUser({
    email: input.email,
    passwordHash,
    fullName: input.fullName,
  });
  await startSession(user.id, "Browser web");
  return {
    user: { id: user.id, email: user.email, fullName: user.fullName, onboarded: false },
  };
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<{ user: CurrentUser | null; error?: string }> {
  if (isSupabase()) {
    const { getSupabaseUserClient } = await import("@/lib/db/supabase/client");
    const supabase = await getSupabaseUserClient();
    const { data, error } = await supabase.auth.signInWithPassword(input);
    if (error || !data.user) {
      return { user: null, error: "Email atau kata sandi salah." };
    }
    const { getProfile } = await import("@/lib/db/store");
    const profile = await getProfile(data.user.id);
    return {
      user: {
        id: data.user.id,
        email: data.user.email ?? input.email,
        fullName: (data.user.user_metadata?.full_name as string | undefined) ?? null,
        onboarded: profile.onboarded,
      },
    };
  }

  const { verifyPassword } = await import("@/lib/auth/password");
  const { appendAudit, getProfile } = await import("@/lib/db/store");
  const user = await getUserByEmail(input.email);
  const valid = user
    ? await verifyPassword(input.password, user.password_hash)
    : await verifyPassword(input.password, "$2a$12$C6UzMDM.H6dfI/f/IKcEe.0YQ7d8v7/8Q6Zz1oQgH7yV0ZfzG6jK");
  if (!user || !valid) return { user: null, error: "Email atau kata sandi salah." };

  await appendAudit({
    userId: user.id,
    entityType: "session",
    entityId: user.id,
    action: "login",
    summary: "Login berhasil",
  });
  await startSession(user.id, "Browser web");
  const profile = await getProfile(user.id);
  return {
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      onboarded: profile.onboarded,
    },
  };
}
