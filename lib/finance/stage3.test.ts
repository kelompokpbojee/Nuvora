import { describe, expect, it } from "vitest";
import { suggestCategory, detectUnusual, detectRecurringPattern } from "./rules";
import { addIntervalYMD, dueDates, nextOccurrence } from "./dates";
import { parseTransactionCsv } from "./csv";

describe("aturan kategorisasi", () => {
  const rules = [
    { id: "r1", name: "Kopi", pattern: "kopi", matchType: "contains" as const, categoryId: "c1", priority: 100, isActive: true },
    { id: "r2", name: "Kopi Kenangan", pattern: "kopi kenangan", matchType: "contains" as const, categoryId: "c2", priority: 50, isActive: true },
    { id: "r3", name: "Nonaktif", pattern: "kopi", matchType: "exact" as const, categoryId: "c3", priority: 1, isActive: false },
  ];

  it("memilih aturan prioritas tertinggi yang aktif", () => {
    expect(suggestCategory(rules, "Beli Kopi Kenangan tadi")?.categoryId).toBe("c2");
    expect(suggestCategory(rules, "Kopi di kedai")?.categoryId).toBe("c1");
  });

  it("menjelaskan alasan saran", () => {
    const s = suggestCategory(rules, "Kopi pagi");
    expect(s?.reason).toContain("Aturan");
    expect(s?.ruleName).toBe("Kopi");
  });

  it("mengabaikan aturan nonaktif dan tidak cocok", () => {
    expect(suggestCategory(rules, "Listrik PLN")).toBeNull();
  });

  it("mendukung exact dan prefix", () => {
    const exact = [{ ...rules[0], matchType: "exact" as const, pattern: "gaji bulanan" }];
    expect(suggestCategory(exact, "Gaji Bulanan")?.categoryId).toBe("c1");
    expect(suggestCategory(exact, "Gaji Bulanan Juni")).toBeNull();
    const prefix = [{ ...rules[0], matchType: "prefix" as const, pattern: "top up" }];
    expect(suggestCategory(prefix, "Top Up GoPay")?.categoryId).toBe("c1");
  });
});

describe("tanggal berulang", () => {
  it("menangani akhir bulan", () => {
    expect(addIntervalYMD("2026-01-31", "monthly")).toBe("2026-02-28");
    expect(addIntervalYMD("2028-01-31", "monthly")).toBe("2028-02-29");
    expect(addIntervalYMD("2028-02-29", "yearly")).toBe("2029-02-28");
  });

  it("harian, mingguan, bulanan, tahunan", () => {
    expect(addIntervalYMD("2026-06-10", "daily")).toBe("2026-06-11");
    expect(addIntervalYMD("2026-06-10", "weekly")).toBe("2026-06-17");
    expect(addIntervalYMD("2026-06-10", "monthly")).toBe("2026-07-10");
    expect(addIntervalYMD("2026-06-10", "yearly")).toBe("2027-06-10");
  });

  it("menghasilkan semua tanggal jatuh tempo hingga hari ini", () => {
    expect(dueDates("2026-06-01", "2026-06-05", "daily")).toEqual([
      "2026-06-01", "2026-06-02", "2026-06-03", "2026-06-04", "2026-06-05",
    ]);
  });

  it("menghentikan jadwal setelah tanggal akhir", () => {
    expect(dueDates("2026-06-01", "2026-12-31", "monthly", "2026-08-01")).toEqual([
      "2026-06-01", "2026-07-01", "2026-08-01",
    ]);
    expect(nextOccurrence("2026-08-01", "monthly", "2026-08-01")).toBeNull();
  });
});

describe("parser CSV", () => {
  it("mem-parsing header Indonesia & field berkoma", () => {
    const result = parseTransactionCsv(
      "tanggal,deskripsi,nominal,jenis\n2026-06-01,\"Kopi, susu\",25000,pengeluaran",
    );
    expect(result.errors).toHaveLength(0);
    expect(result.rows[0].fields.description).toBe("Kopi, susu");
    expect(result.rows[0].fields.amount).toBe("25000");
  });

  it("menolak header yang kurang", () => {
    const result = parseTransactionCsv("tanggal,deskripsi\n2026-06-01,Kopi");
    expect(result.errors[0].reason).toContain("Header wajib");
  });

  it("mencatat baris dengan jumlah kolom salah", () => {
    const result = parseTransactionCsv(
      "tanggal,deskripsi,nominal,jenis\n2026-06-01,Kopi,25000",
    );
    expect(result.rows).toHaveLength(0);
    expect(result.errors[0].rowNumber).toBe(1);
  });
});

describe("deteksi pola & pengeluaran tidak biasa", () => {
  it("mendeteksi pengeluaran tidak biasa", () => {
    const peers = [
      { amount: 100_000, categoryId: "c1" },
      { amount: 120_000, categoryId: "c1" },
      { amount: 110_000, categoryId: "c1" },
    ];
    expect(detectUnusual(peers, { amount: 500_000, categoryId: "c1" }).isUnusual).toBe(true);
    expect(detectUnusual(peers, { amount: 120_000, categoryId: "c1" }).isUnusual).toBe(false);
  });

  it("tidak menyimpulkan dengan data kurang", () => {
    expect(detectUnusual([{ amount: 100_000, categoryId: "c1" }], { amount: 999_000, categoryId: "c1" }).isUnusual).toBe(false);
  });

  it("mendeteksi pola berulang", () => {
    const txs = [
      { id: "1", description: "Sewa", amount: 1_000_000, occurredAt: "2026-01-01T04:00:00Z" },
      { id: "2", description: "Sewa", amount: 1_000_000, occurredAt: "2026-02-01T04:00:00Z" },
    ];
    const result = detectRecurringPattern(txs, { id: "3", description: "Sewa", amount: 1_000_000, occurredAt: "2026-03-01T04:00:00Z" });
    expect(result.count).toBe(2);
    expect(result.averageGapDays).toBeGreaterThan(25);
  });
});
