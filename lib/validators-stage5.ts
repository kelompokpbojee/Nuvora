import { z } from "zod";
import { moneyInput } from "@/lib/validators";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.");
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format jam harus HH:MM.");

export const goalSchema = z.object({
  name: z.string().trim().min(2, "Nama target minimal 2 karakter.").max(80),
  targetAmount: moneyInput,
  targetDate: ymd.nullable().optional(),
});

export const contributionSchema = z.object({
  amount: moneyInput,
  note: z.string().trim().max(240).nullable().optional(),
  kind: z.enum(["tracked", "verified_transfer"]).default("tracked"),
});

export const notificationPreferencesSchema = z.object({
  budgetAlerts: z.boolean().optional(),
  billReminders: z.boolean().optional(),
  weeklySummary: z.boolean().optional(),
  unusualExpense: z.boolean().optional(),
  savingReminder: z.boolean().optional(),
  syncStatus: z.boolean().optional(),
  frequency: z.enum(["harian", "mingguan", "realtime"]).optional(),
  quietStart: hhmm.nullable().optional(),
  quietEnd: hhmm.nullable().optional(),
});

export const aiQuerySchema = z.object({
  question: z.string().trim().min(3, "Pertanyaan terlalu pendek.").max(500),
});
