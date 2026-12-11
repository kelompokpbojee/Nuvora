import { Banknote, Building2, Landmark, PiggyBank, Wallet } from "lucide-react";
import type { AccountType } from "@/types/domain";

const map = {
  cash: { icon: Banknote, color: "text-emerald", bg: "bg-emerald-light" },
  bank: { icon: Building2, color: "text-navy", bg: "bg-navy/5" },
  ewallet: { icon: Wallet, color: "text-[#6D28D9]", bg: "bg-[#6D28D9]/10" },
  savings: { icon: PiggyBank, color: "text-warning", bg: "bg-warning/10" },
  custom: { icon: Landmark, color: "text-ink-secondary", bg: "bg-slate-100" },
} as const;

export function AccountTypeIcon({ type }: { type: AccountType }) {
  const { icon: Icon, color, bg } = map[type];
  return (
    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${bg} ${color}`}>
      <Icon className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}

export const accountTypeLabels: Record<AccountType, string> = {
  cash: "Tunai",
  bank: "Rekening bank",
  ewallet: "Dompet digital",
  savings: "Tabungan",
  custom: "Akun khusus",
};
