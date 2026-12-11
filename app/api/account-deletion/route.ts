import { ok, requireUser, unauthorized } from "@/lib/api";
import { requestAccountDeletion } from "@/lib/db/aux-store";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({})) as { confirm?: string };
  if (body.confirm !== "HAPUS") {
    return new Response(
      JSON.stringify({ error: "Konfirmasi tidak valid. Ketik HAPUS untuk melanjutkan." }),
      { status: 400 },
    );
  }
  const scheduledAt = await requestAccountDeletion(user.id);
  return ok({ scheduledAt, status: "scheduled" });
}
