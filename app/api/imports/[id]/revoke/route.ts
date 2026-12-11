import { badRequest, ok, requireUser, unauthorized } from "@/lib/api";
import { getImportBatch, revokeImportBatch } from "@/lib/db/store";

type Params = { params: Promise<{ id: string }> };

/** Mencabut izin/kelompok impor; transaksi yang sudah dibuat tidak dihapus. */
export async function POST(_req: Request, { params }: Params) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!(await getImportBatch(user.id, id))) return badRequest("Kelompok impor tidak ditemukan.");
  await revokeImportBatch(user.id, id);
  return ok({ success: true });
}
