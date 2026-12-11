import { z } from "zod";
import { moneyInput } from "@/lib/validators";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.");

export const ruleSchema = z.object({
  name: z.string().trim().min(2, "Nama aturan minimal 2 karakter.").max(60),
  matchType: z.enum(["contains", "exact", "prefix"]),
  pattern: z.string().trim().min(1, "Pola wajib diisi.").max(120),
  categoryId: z.string().min(1, "Kategori wajib dipilih."),
  priority: z.number().int().min(0).max(1000).default(100),
});

export const importSchema = z.object({
  consent: z.literal(true, {
    errorMap: () => ({ message: "Persetujuan eksplisit diperlukan untuk mengimpor data." }),
  }),
  filename: z.string().trim().min(1).max(120),
  csv: z.string().min(1, "File CSV kosong.").max(2_000_000),
  defaultAccountId: z.string().min(1, "Akun tujuan wajib dipilih."),
});

export const importCommitSchema = z.object({
  rows: z.array(z.object({
    date: ymd,
    description: z.string().trim().min(1).max(120),
    amount: z.number().int().positive(),
    type: z.enum(["income", "expense"]),
    accountId: z.string().min(1),
    categoryId: z.string().nullable().optional(),
    paymentMethod: z.string().nullable().optional(),
    note: z.string().nullable().optional(),
  })).min(1).max(1000),
});

export const recurringSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: moneyInput,
  description: z.string().trim().min(1, "Deskripsi wajib diisi.").max(120),
  accountId: z.string().min(1),
  categoryId: z.string().nullable().optional(),
  frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
  startDate: ymd,
  endDate: ymd.nullable().optional(),
});
