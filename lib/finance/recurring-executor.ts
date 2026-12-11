import "server-only";

import {
  getRecurring,
  hasExecution,
  insertTransaction,
  listRecurring,
  recordExecution,
  setRecurringFlag,
  updateRecurring,
} from "@/lib/db/store";
import { appendAudit } from "@/lib/db/store";
import { dayStartISO, dueDates, jakartaToday, nextOccurrence } from "./dates";

export interface ExecutionSummary {
  processed: number;
  skipped: number;
  failed: number;
  details: Array<{ recurringId: string; date: string; status: string; reason?: string }>;
}

/**
 * Execute all due recurring transactions for a user, idempotently.
 * Each (recurring id, scheduled date) is recorded before/after insertion so a
 * replay never creates a duplicate.
 */
export async function executeDueRecurring(
  userId: string,
  todayYMD = jakartaToday(),
): Promise<ExecutionSummary> {
  const summary: ExecutionSummary = { processed: 0, skipped: 0, failed: 0, details: [] };
  const recurring = await listRecurring(userId);

  for (const item of recurring) {
    if (item.isCancelled || item.isPaused) continue;
    if (item.nextRunDate > todayYMD) continue;
    const dates = dueDates(item.nextRunDate, todayYMD, item.frequency, item.endDate);
    let lastProcessed = item.nextRunDate;

    for (const ymd of dates) {
      const key = `${item.id}:${ymd}`;
      if (await hasExecution(userId, item.id, ymd)) {
        summary.skipped++;
        summary.details.push({ recurringId: item.id, date: ymd, status: "skipped", reason: "Sudah dieksekusi" });
        lastProcessed = ymd;
        continue;
      }
      try {
        await recordExecution({
          recurringId: item.id,
          userId,
          scheduledFor: ymd,
          transactionId: null,
          status: "executed",
          idempotencyKey: key,
        });
        const transaction = await insertTransaction({
          userId,
          accountId: item.accountId,
          categoryId: item.categoryId,
          type: item.type,
          amount: item.amount,
          description: `${item.description} (berulang)`,
          paymentMethod: null,
          note: `Eksekusi terjadwal ${ymd}`,
          occurredAt: dayStartISO(ymd),
          status: "completed",
          clientRequestId: key,
        });
        lastProcessed = ymd;
        summary.processed++;
        summary.details.push({ recurringId: item.id, date: ymd, status: "executed" });
        void transaction;
      } catch (error) {
        summary.failed++;
        summary.details.push({
          recurringId: item.id,
          date: ymd,
          status: "failed",
          reason: error instanceof Error ? error.message : "Gagal dieksekusi",
        });
      }
    }

    const next = nextOccurrence(lastProcessed, item.frequency, item.endDate);
    if (next) {
      await updateRecurring(userId, item.id, { nextRunDate: next });
    } else {
      await setRecurringFlag(userId, item.id, "is_cancelled", true);
    }
    if (summary.processed > 0) {
      await appendAudit({
        userId,
        entityType: "recurring",
        entityId: item.id,
        action: "executed",
        summary: `Eksekusi ${summary.processed} transaksi berulang`,
      });
    }
  }
  return summary;
}
