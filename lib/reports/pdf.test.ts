import { describe, expect, it } from "vitest";
import { buildSimplePdf } from "./pdf";
import { toCsv } from "./serialize";

describe("laporan", () => {
  it("menghasilkan PDF dengan header dan xref yang valid", () => {
    const pdf = buildSimplePdf("Laporan Bulanan", ["Pemasukan  1000000", "Pengeluaran  250000"]);
    const text = pdf.toString("latin1");
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("xref");
    expect(text).toContain("startxref");
    expect(text).toContain("%%EOF");
    expect(text).toMatch(/\/Type \/Catalog/);
    expect(text).toContain("Pemasukan");
  });

  it("memotong teks panjang agar tidak merusak PDF", () => {
    const pdf = buildSimplePdf("Laporan", ["x".repeat(500)]).toString("latin1");
    expect(pdf).toContain("x".repeat(160));
  });

  it("CSV memuat periode, mata uang, dan waktu pembuatan", () => {
    const csv = toCsv({
      title: "Laporan Bulanan",
      periodLabel: "Juni 2026",
      period: "2026-06-01 - 2026-06-30",
      currency: "IDR",
      generatedAt: "2026-06-01T00:00:00.000Z",
      columns: ["Komponen", "Nominal"],
      rows: [["Pemasukan", "1000000"]],
    });
    expect(csv).toContain("# Mata uang: IDR");
    expect(csv).toContain("# Dibuat: 2026-06-01T00:00:00.000Z");
    expect(csv).toContain("Pemasukan,1000000");
  });

  it("CSV meng-escape koma dan tanda kutip", () => {
    const csv = toCsv({
      title: "T", periodLabel: "p", period: "p", currency: "IDR",
      generatedAt: "t", columns: ["Nama"], rows: [['Kopi, "susu"']],
    });
    expect(csv).toContain('"Kopi, ""susu"""');
  });
});
