import { describe, expect, it } from "vitest";
import { computeGoalProgress } from "./goals";
import { buildNotifications, type NotificationInput } from "./notifications";
import type { NotificationPreferences } from "@/lib/db/store";
import type { BudgetProgress } from "@/types/domain";

const prefs: NotificationPreferences = {
  budgetAlerts: true,
  billReminders: true,
  weeklySummary: true,
  unusualExpense: true,
  savingReminder: true,
  syncStatus: true,
  frequency: "harian",
  quietStart: null,
  quietEnd: null,
};

const baseInput = (overrides: Partial<NotificationInput> = {}): NotificationInput => ({
  today: "2026-06-15",
  budgets: [],
  recurring: [],
  goals: [],
  contributions: [],
  transactions: [],
  preferences: prefs,
  pendingSync: 0,
  ...overrides,
});

const budgetProgress = (id: string, usedPercent: number): BudgetProgress => ({
  budget: {
    id, userId: "u1", name: "Makan", amount: 1_000_000, period: "monthly",
    startDate: "2026-06-01", endDate: "2026-06-30", categoryId: null,
    alert50: true, alert80: true, alert100: true, isArchived: false,
  },
  spent: usedPercent * 10_000,
  remaining: (100 - usedPercent) * 10_000,
  usedPercent,
  status: usedPercent >= 100 ? "exceeded" : usedPercent >= 80 ? "danger" : usedPercent >= 50 ? "warning" : "safe",
});

describe("progres target tabungan", () => {
  const goal = {
    id: "g1", name: "Dana darurat", targetAmount: 1_000_000,
    targetDate: "2026-12-31", createdAt: "2026-01-01T00:00:00.000Z",
  };

  it("membedakan kontribusi terverifikasi dan hanya dilacak", () => {
    const p = computeGoalProgress(goal, [
      { amount: 400_000, kind: "tracked" },
      { amount: 100_000, kind: "verified_transfer" },
    ], "2026-06-15");
    expect(p.saved).toBe(500_000);
    expect(p.verified).toBe(100_000);
    expect(p.trackedOnly).toBe(400_000);
    expect(p.remaining).toBe(500_000);
    expect(p.percent).toBe(50);
  });

  it("menghitung sisa hari dan kebutuhan per hari", () => {
    const p = computeGoalProgress(goal, [{ amount: 500_000, kind: "tracked" }], "2026-11-01");
    expect(p.daysLeft).toBeGreaterThan(0);
    expect(p.requiredPerDay).toBeGreaterThan(0);
  });

  it("target tanpa tanggal tidak mengklaim on-track", () => {
    const p = computeGoalProgress({ ...goal, targetDate: null }, [], "2026-06-15");
    expect(p.onTrack).toBeNull();
    expect(p.daysLeft).toBeNull();
  });

  it("menandai selesai", () => {
    const p = computeGoalProgress(goal, [{ amount: 1_000_000, kind: "verified_transfer" }], "2026-06-15");
    expect(p.completed).toBe(true);
    expect(p.remaining).toBe(0);
  });
});

describe("notifikasi cerdas", () => {
  it("memberi peringatan anggaran pada ambang tertinggi", () => {
    const list = buildNotifications(baseInput({ budgets: [budgetProgress("b1", 85)] }));
    const alert = list.find((n) => n.kind === "budget_alert");
    expect(alert?.title).toContain("80%");
    expect(alert?.dedupeKey).toBe("budget:b1:80:2026-06-01");
  });

  it("menghasilkan kunci unik yang sama untuk data sama", () => {
    const a = buildNotifications(baseInput({ budgets: [budgetProgress("b1", 85)] }));
    const b = buildNotifications(baseInput({ budgets: [budgetProgress("b1", 85)] }));
    expect(a[0].dedupeKey).toBe(b[0].dedupeKey);
  });

  it("mengingatkan jadwal dalam 7 hari", () => {
    const list = buildNotifications(baseInput({
      recurring: [{ id: "r1", description: "Sewa", nextRunDate: "2026-06-20", isPaused: false, isCancelled: false }],
    }));
    expect(list.some((n) => n.kind === "bill_reminder")).toBe(true);
  });

  it("tidak mengingatkan jadwal yang dijeda", () => {
    const list = buildNotifications(baseInput({
      recurring: [{ id: "r1", description: "Sewa", nextRunDate: "2026-06-20", isPaused: true, isCancelled: false }],
    }));
    expect(list.some((n) => n.kind === "bill_reminder")).toBe(false);
  });

  it("menghormati preferensi yang dimatikan", () => {
    const list = buildNotifications(baseInput({
      budgets: [budgetProgress("b1", 90)],
      preferences: { ...prefs, budgetAlerts: false },
    }));
    expect(list.some((n) => n.kind === "budget_alert")).toBe(false);
  });

  it("tidak membuat notifikasi selama jam tenang", () => {
    const list = buildNotifications(baseInput({
      budgets: [budgetProgress("b1", 90)],
      preferences: { ...prefs, quietStart: "00:00", quietEnd: "23:59" },
    }));
    expect(list).toHaveLength(0);
  });

  it("memberi pengingat menabung untuk target yang tidak ada kontribusi", () => {
    const list = buildNotifications(baseInput({
      goals: [{ id: "g1", name: "Dana darurat", targetAmount: 1_000_000, targetDate: "2026-07-01", createdAt: "2026-01-01T00:00:00.000Z" }],
    }));
    expect(list.some((n) => n.kind === "saving_reminder")).toBe(true);
  });

  it("memberi status sinkronisasi saat ada antrean", () => {
    const list = buildNotifications(baseInput({ pendingSync: 3 }));
    expect(list.find((n) => n.kind === "sync_status")?.body).toContain("3");
  });
});
