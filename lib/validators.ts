import { z } from "zod";
import { parseAmountToIDR } from "@/lib/money";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD.");

function moneySchema(allowZero: boolean) {
  return z
    .string()
    .min(1, "Nominal wajib diisi.")
    .transform((value, ctx) => {
      const amount = parseAmountToIDR(value, allowZero);
      if (amount === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Nominal tidak valid. Gunakan angka, misalnya 1500000 atau 1.500.000.",
        });
        return z.NEVER;
      }
      return amount;
    });
}

/** Transactions must have a strictly positive amount. */
export const moneyInput = moneySchema(false);

/** Opening balances legitimately start at zero. */
export const moneyInputZero = moneySchema(true);

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email tidak valid."),
  password: z
    .string()
    .min(8, "Kata sandi minimal 8 karakter.")
    .regex(/[a-zA-Z]/, "Kata sandi harus mengandung huruf.")
    .regex(/\d/, "Kata sandi harus mengandung angka."),
  fullName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(80),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Email tidak valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export const onboardingSchema = z.object({
  goal: z.string().trim().max(120).nullable().optional(),
});

export const accountSchema = z.object({
  name: z.string().trim().min(2, "Nama akun minimal 2 karakter.").max(60),
  type: z.enum(["cash", "bank", "ewallet", "savings", "custom"]),
  openingBalance: moneyInputZero.default("0"),
  institution: z.string().trim().max(60).nullable().optional(),
  note: z.string().trim().max(240).nullable().optional(),
});

export const transactionSchema = z.object({
  type: z.enum(["income", "expense"]),
  amount: moneyInput,
  description: z.string().trim().min(1, "Deskripsi wajib diisi.").max(120),
  categoryId: z.string().nullable().optional(),
  accountId: z.string().min(1, "Akun wajib dipilih."),
  occurredAt: z.string().datetime({ offset: true }).or(isoDate),
  paymentMethod: z.string().trim().max(60).nullable().optional(),
  note: z.string().trim().max(500).nullable().optional(),
  status: z.enum(["draft", "pending", "completed"]).default("completed"),
});

export const transferSchema = z.object({
  fromAccountId: z.string().min(1),
  toAccountId: z.string().min(1),
  amount: moneyInput,
  description: z.string().trim().max(120).nullable().optional(),
  occurredAt: z.string().datetime({ offset: true }).or(isoDate),
});

export const refundSchema = z.object({
  originalTxId: z.string().min(1),
  amount: moneyInput,
  reason: z.string().trim().min(1, "Alasan wajib diisi.").max(240),
  reference: z.string().trim().max(120).nullable().optional(),
});

export const budgetSchema = z.object({
  name: z.string().trim().min(2, "Nama anggaran minimal 2 karakter.").max(60),
  amount: moneyInput,
  period: z.enum(["weekly", "monthly", "custom"]),
  startDate: isoDate,
  endDate: isoDate,
  categoryId: z.string().nullable().optional(),
  alert50: z.boolean().default(true),
  alert80: z.boolean().default(true),
  alert100: z.boolean().default(true),
});

export const reconciliationSchema = z.object({
  accountId: z.string().min(1),
  externalBalance: moneyInputZero,
  note: z.string().trim().max(300).nullable().optional(),
  adjustmentReason: z.string().trim().min(1, "Alasan penyesuaian wajib diisi.").max(240),
});
