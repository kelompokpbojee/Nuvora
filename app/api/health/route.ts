import { ok } from "@/lib/api";
import { getDbDriver } from "@/lib/db/driver";
import { getProfile } from "@/lib/db/store";
import { getCurrentUser } from "@/lib/auth/session";

/** Privacy-safe health endpoint: no financial data is returned. */
export async function GET() {
  const user = await getCurrentUser();
  let dbOk = true;
  try {
    if (user) await getProfile(user.id);
  } catch {
    dbOk = false;
  }
  return ok({
    status: dbOk ? "ok" : "degraded",
    driver: getDbDriver(),
    dbOk,
    authenticated: !!user,
    serverTime: new Date().toISOString(),
    version: "1.0.0-stage4",
  });
}
