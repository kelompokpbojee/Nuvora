import { badRequest, ok, unauthorized, withIdempotency, idempotencyKey, zodMessage, requireUser } from "@/lib/api";
import { createAccount, listAccounts, listArchivedAccounts } from "@/lib/db/store";
import { accountSchema } from "@/lib/validators";

export async function GET() {
  const user = await requireUser();
  if (!user) return unauthorized();
  const [accounts, archived] = await Promise.all([
    listAccounts(user.id),
    listArchivedAccounts(user.id),
  ]);
  return ok({ accounts, archived });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => null);
  const parsed = accountSchema.safeParse(body);
  if (!parsed.success) return badRequest(zodMessage(parsed.error));

  return withIdempotency(user, "accounts.create", idempotencyKey(req), async () => {
    const account = await createAccount({
      userId: user.id,
      name: parsed.data.name,
      type: parsed.data.type,
      openingBalance: parsed.data.openingBalance,
      institution: parsed.data.institution ?? null,
      note: parsed.data.note ?? null,
    });
    return ok({ account }, 201);
  });
}
