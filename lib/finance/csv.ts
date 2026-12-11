/** Small, dependency-free CSV parser for Indonesian transaction exports. */

export interface ParsedCsvRow {
  rowNumber: number;
  fields: Record<string, string>;
}

export interface CsvError {
  rowNumber: number;
  reason: string;
  raw: string;
}

export interface CsvParseResult {
  rows: ParsedCsvRow[];
  errors: CsvError[];
}

function splitLine(line: string, delimiter = ","): string[] {
  const out: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (ch === delimiter && !quoted) {
      out.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current.trim());
  return out;
}

const aliases: Record<string, string[]> = {
  date: ["tanggal", "date", "tgl", "waktu"],
  description: ["deskripsi", "description", "keterangan", "nama", "merchant"],
  amount: ["nominal", "amount", "jumlah", "total", "nilai"],
  type: ["jenis", "type", "tipe"],
  account: ["akun", "account", "dompet"],
  category: ["kategori", "category"],
  paymentMethod: ["metode", "payment", "pembayaran"],
  note: ["catatan", "note", "notes"],
};

function canonical(header: string): string | null {
  const h = header.trim().toLowerCase().replace(/^\ufeff/, "");
  for (const [key, list] of Object.entries(aliases)) {
    if (list.includes(h)) return key;
  }
  return null;
}

/** Parse CSV text. Header is required and must include date, description, amount. */
export function parseTransactionCsv(text: string): CsvParseResult {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    return { rows: [], errors: [{ rowNumber: 0, reason: "CSV kosong atau hanya header.", raw: "" }] };
  }

  const headers = splitLine(lines[0]).map(canonical);
  const required = ["date", "description", "amount"];
  const missing = required.filter((r) => !headers.includes(r));
  if (missing.length > 0) {
    return {
      rows: [],
      errors: [{
        rowNumber: 0,
        reason: `Header wajib tidak ditemukan: ${missing.join(", ")}.`,
        raw: lines[0],
      }],
    };
  }

  const rows: ParsedCsvRow[] = [];
  const errors: CsvError[] = [];
  for (let i = 1; i < lines.length; i++) {
    const values = splitLine(lines[i]);
    if (values.length !== headers.length) {
      errors.push({
        rowNumber: i,
        reason: `Jumlah kolom ${values.length} tidak sesuai header ${headers.length}.`,
        raw: lines[i],
      });
      continue;
    }
    const fields: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) fields[h] = values[idx];
    });
    rows.push({ rowNumber: i, fields });
  }
  return { rows, errors };
}
