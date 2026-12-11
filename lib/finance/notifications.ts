/**
 * Deterministic smart notifications. No external service, no fabricated data.
 * Every candidate has a stable dedupe key so the same alert is never stored twice.
 */
import { addDaysYMD, jakartaToday } from "./dates";
import { detectUnusual } from "./rules";
import { computeGoalProgress, type GoalLike } from "./goals";
import type { BudgetProgress } from "@/types/domain";
import type { NotificationPreferences } from "@/lib/db/store";

export interface NotificationCandidate {
  kind: string;
  title: string;
  body: string;
  dedupeKey: string;
}

export interface NotificationInput {
  today: string;
  budgets: BudgetProgress[];
  recurring: Array<{ id: string; description: string; nextRunDate: string; isPaused: boolean; isCancelled: boolean }>;
  goals: GoalLike[];
  contributions: Array<{ goalId: string; amount: number; kind: "tracked" | "verified_transfer"; createdAt: string }>;
  transactions: Array<{ id: string; amount: number; categoryId: string | null; occurredAt: string; description: string }>;
  preferences: NotificationPreferences;
  pendingSync: number;
}

function inQuietHours(prefs: NotificationPreferences, now = new Date()): boolean {
  if (!prefs.quietStart || !prefs.quietEnd) return false;
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(now);
  return time >= prefs.quietStart && time <= prefs.quietEnd;
}

export function buildNotifications(input: NotificationInput): NotificationCandidate[] {
  if (inQuietHours(input.preferences)) return [];
  const out: NotificationCandidate[] = [];
  const today = input.today;

  if (input.preferences.budgetAlerts) {
    for (const b of input.budgets) {
      const pct = b.usedPercent ?? 0;
      const thresholds: Array<[number, boolean]> = [
        [100, b.budget.alert100],
        [80, b.budget.alert80],
        [50, b.budget.alert50],
      ];
      const hit = thresholds.find(([threshold, enabled]) => enabled && pct >= threshold);
      if (hit) {
        out.push({
          kind: "budget_alert",
          title: `Anggaran "${b.budget.name}" ${hit[0]}%`,
          body: `Terpakai ${b.spent} dari ${b.budget.amount}. Sisa ${Math.max(0, b.remaining)}.`,
          dedupeKey: `budget:${b.budget.id}:${hit[0]}:${b.budget.startDate}`,
        });
      }
    }
  }

  if (input.preferences.billReminders) {
    const soon = addDaysYMD(today, 7);
    for (const r of input.recurring) {
      if (r.isPaused || r.isCancelled) continue;
      if (r.nextRunDate >= today && r.nextRunDate <= soon) {
        out.push({
          kind: "bill_reminder",
          title: `Jatuh tempo: ${r.description}`,
          body: `Dijadwalkan pada ${r.nextRunDate}. Periksa saldo akunmu.`,
          dedupeKey: `bill:${r.id}:${r.nextRunDate}`,
        });
      }
    }
  }

  if (input.preferences.savingReminder) {
    for (const goal of input.goals) {
      const progress = computeGoalProgress(
        goal,
        input.contributions.filter((c) => c.goalId === goal.id),
        today,
      );
      if (progress.completed) continue;
      const recent = input.contributions.some(
        (c) => c.goalId === goal.id && c.createdAt.slice(0, 10) >= addDaysYMD(today, -7),
      );
      const nearDeadline = goal.targetDate !== null && goal.targetDate <= addDaysYMD(today, 30);
      if (!recent || nearDeadline) {
        out.push({
          kind: "saving_reminder",
          title: `Target tabungan: ${goal.name}`,
          body: nearDeadline
            ? `Tersisa ${progress.daysLeft} hari. Kebutuhan perkiraan ${progress.requiredPerDay} per hari.`
            : `Progres ${progress.percent ?? 0}%. Tambahkan kontribusi kecil secara rutin.`,
          dedupeKey: `saving:${goal.id}:${today.slice(0, 7)}`,
        });
      }
    }
  }

  if (input.preferences.unusualExpense) {
    const recent = input.transactions.filter((t) => t.occurredAt.slice(0, 10) >= addDaysYMD(today, -30));
    for (const tx of recent) {
      const result = detectUnusual(
        recent.filter((t) => t.id !== tx.id).map((t) => ({ amount: t.amount, categoryId: t.categoryId })),
        { amount: tx.amount, categoryId: tx.categoryId },
      );
      if (result.isUnusual) {
        out.push({
          kind: "unusual_expense",
          title: "Pengeluaran tidak biasa",
          body: `${tx.description}: ${result.reason}`,
          dedupeKey: `unusual:${tx.id}`,
        });
      }
    }
  }

  if (input.preferences.weeklySummary && today.endsWith("01")) {
    out.push({
      kind: "weekly_summary",
      title: "Ringkasan mingguan",
      body: "Lihat dasbor untuk ringkasan arus kas dan anggaran minggu ini.",
      dedupeKey: `weekly:${today.slice(0, 7)}`,
    });
  }

  if (input.preferences.syncStatus && input.pendingSync > 0) {
    out.push({
      kind: "sync_status",
      title: "Catatan menunggu sinkronisasi",
      body: `${input.pendingSync} catatan lokal belum terkirim. Buka halaman Sinkronisasi.`,
      dedupeKey: `sync:${today}:${input.pendingSync}`,
    });
  }

  return out;
}
