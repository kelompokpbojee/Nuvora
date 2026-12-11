import { ok, requireUser, unauthorized } from "@/lib/api";
import { appendAudit } from "@/lib/db/store";
import { buildReport, toCsv, toPdf, type ReportKind } from "@/lib/reports/build";

const KINDS: ReportKind[] = ["monthly", "annual", "category", "account", "budget", "recurring", "savings"];

/** Reports are generated per request from authorized data; no stored file to expire. */
export async function GET(req: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind") as ReportKind;
  const format = url.searchParams.get("format") === "pdf" ? "pdf" : "csv";
  if (!KINDS.includes(kind)) {
    return new Response(JSON.stringify({ error: "Jenis laporan tidak dikenal." }), { status: 400 });
  }
  const now = new Date();
  const year = Number(url.searchParams.get("year")) || now.getUTCFullYear();
  const month = Number(url.searchParams.get("month")) || now.getUTCMonth() + 1;
  if (year < 2000 || year > 2100 || month < 1 || month > 12) {
    return new Response(JSON.stringify({ error: "Periode tidak valid." }), { status: 400 });
  }

  const report = await buildReport(user.id, kind, year, month);
  const filename = `nuvora-${kind}-${year}-${String(month).padStart(2, "0")}.${format}`;
  const headers = {
    "Content-Type": format === "pdf" ? "application/pdf" : "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
  };

  await appendAudit({
    userId: user.id,
    entityType: "report",
    entityId: `${kind}-${year}-${month}`,
    action: "generated",
    summary: `Laporan ${kind} (${format}) dibuat`,
  });

  if (format === "pdf") {
    return new Response(new Uint8Array(toPdf(report)), { status: 200, headers });
  }
  return new Response(toCsv(report), { status: 200, headers });
}
