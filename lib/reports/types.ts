export type ReportKind =
  | "monthly" | "annual" | "category" | "account"
  | "budget" | "recurring" | "savings";

export interface ReportData {
  title: string;
  periodLabel: string;
  period: string;
  currency: "IDR";
  generatedAt: string;
  columns: string[];
  rows: string[][];
}
