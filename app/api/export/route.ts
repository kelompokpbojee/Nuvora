import { requireUser, unauthorized } from "@/lib/api";
import { exportUserData } from "@/lib/db/aux-store";

/** Personal data export (PDP Law data subject request). */
export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const json = await exportUserData(user.id);
  return new Response(json, {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="nuvora-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
