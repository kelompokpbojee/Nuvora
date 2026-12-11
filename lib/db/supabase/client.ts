import "server-only";

import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseConfig } from "@/lib/db/driver";

/**
 * User-scoped client. RLS policies on every table enforce ownership; the
 * anon key is safe to use here because there is no service-role privilege.
 */
export async function getSupabaseUserClient(): Promise<any> {
  const { url, anonKey } = supabaseConfig();
  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: CookieOptions }>) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot set cookies. Middleware refresh handles it.
        }
      },
    },
  });
}

let adminClient: any = null;

/**
 * Server-only privileged client. NEVER import this into a client component
 * and never expose the service-role key with a NEXT_PUBLIC_ prefix.
 */
export function getSupabaseAdminClient(): any {
  if (adminClient) return adminClient;
  const { url, serviceRoleKey } = supabaseConfig();
  if (!serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY wajib diisi untuk operasi admin.");
  }
  adminClient = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return adminClient;
}
