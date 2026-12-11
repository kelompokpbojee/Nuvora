/**
 * Database driver selection.
 *
 * Default: "sqlite" — fully functional local ledger, no credentials required.
 * Set NUVORA_DB_DRIVER=supabase together with the Supabase env vars below to
 * switch every repository call to Supabase/PostgreSQL with RLS.
 *
 * Nothing here is read by client components; secrets stay server-side.
 */

export type DbDriver = "sqlite" | "supabase";

export function getDbDriver(): DbDriver {
  return process.env.NUVORA_DB_DRIVER === "supabase" ? "supabase" : "sqlite";
}

export function isSupabase(): boolean {
  return getDbDriver() === "supabase";
}

export function supabaseConfig(): { url: string; anonKey: string; serviceRoleKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase belum dikonfigurasi. Isi NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }
  return { url, anonKey, serviceRoleKey: serviceRoleKey ?? "" };
}
