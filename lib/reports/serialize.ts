import type { ReportData } from "./types";

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

/** UTF-8 BOM helps spreadsheet apps read Indonesian currency/punctuation. */
export function toCsv(report: ReportData): string {
  const lines = [
    `# ${report.title}`,
    `# Periode: ${report.period}`,
    `# Mata uang: ${report.currency}`,
    `# Dibuat: ${report.generatedAt}`,
    "",
    report.columns.map(csvCell).join(","),
    ...report.rows.map((row) => row.map(csvCell).join(",")),
  ];
  return "\ufeff" + lines.join("\r\n") + "\r\n";
}
