import { endSession } from "@/lib/auth/session";
import { ok } from "@/lib/api";

export async function POST() {
  await endSession();
  return ok({ success: true });
}
