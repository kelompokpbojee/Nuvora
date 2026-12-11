/**
 * Exact money utilities.
 *
 * NUVORA stores money as INTEGER Rupiah. IDR has no circulating minor unit,
 * so an integer amount IS the exact amount — no floating point anywhere in
 * the financial path. User input is parsed into an integer with explicit,
 * documented rounding rules and validated before it reaches the engine.
 */

export const IDR_FORMATTER = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export const NUMBER_FORMATTER = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

/** Format an integer Rupiah amount for display: "Rp1.500.000". */
export function formatIDR(amount: number): string {
  assertMoney(amount);
  return IDR_FORMATTER.format(amount);
}

/** Format without the currency symbol (useful in tight UI spaces). */
export function formatNumber(amount: number): string {
  assertMoney(amount);
  return NUMBER_FORMATTER.format(amount);
}

/** Compact display for cards, e.g. "Rp1,5 jt". */
export function formatCompactIDR(amount: number): string {
  assertMoney(amount);
  const abs = Math.abs(amount);
  const sign = amount < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}Rp${trim(abs / 1_000_000_000)} M`;
  if (abs >= 1_000_000) return `${sign}Rp${trim(abs / 1_000_000)} jt`;
  if (abs >= 1_000) return `${sign}Rp${trim(abs / 1_000)} rb`;
  return `${sign}Rp${abs}`;
}

function trim(n: number): string {
  return n
    .toFixed(1)
    .replace(/\.0$/, "")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Reject non-integers, NaN and unsafe integers before any arithmetic. */
export function assertMoney(amount: number): void {
  if (!Number.isSafeInteger(amount)) {
    throw new Error("Jumlah bukan bilangan bulat Rupiah yang valid.");
  }
}

/**
 * Parse Indonesian user input into integer Rupiah.
 * Accepts: "1500000", "1.500.000", "Rp 1.500.000", "1,5 jt", "500rb".
 * Rejects negative values, multiple separators in wrong positions and junk.
 */
export function parseAmountToIDR(raw: string, allowZero = false): number | null {
  if (typeof raw !== "string") return null;
  let s = raw.trim().toLowerCase();
  if (!s) return null;
  if (s.startsWith("-")) return null;

  // Strip currency symbol, then allow a space before a suffix ("1,5 jt").
  s = s.replace(/^rp\.?\s*/, "");

  // Suffix shorthand.
  let multiplier = 1;
  const suffixMatch = s.match(/(jt|juta|rb|ribu|k|m)\s*$/);
  if (suffixMatch) {
    multiplier = suffixMatch[1].startsWith("j") ? 1_000_000 : 1_000;
    s = s.slice(0, suffixMatch.index).trim();
  }

  // Remove all remaining whitespace (handles "Rp 1.500.000" and "1 000 000").
  s = s.replace(/\s+/g, "");

  // Detect a decimal part (either "," or "." when there is no valid
  // thousands grouping) and treat it as a fraction of the base unit.
  let fraction = 0;
  const m = s.match(/^(.*)[.,](\d{1,2})$/);
  if (m) {
    const head = m[1];
    if (/^\d{1,3}(\.\d{3})+$/.test(head)) {
      // Dots were thousands separators, e.g. "1.500,50" -> ignore decimals.
      s = head.replace(/\./g, "");
    } else {
      fraction = Number(`0.${m[2]}`);
      s = head;
    }
  }

  if (/\./.test(s)) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(s)) return null;
    s = s.replace(/\./g, "");
  }
  if (/,/.test(s)) return null;
  if (!/^\d+$/.test(s)) return null;

  const value = Math.floor(Number(s) * multiplier + fraction * multiplier);
  if (!Number.isSafeInteger(value) || value < 0) return null;
  if (value === 0 && !allowZero) return null;
  return value;
}

/** Percentage helper. Returns null when the base is zero. */
export function percent(part: number, total: number): number | null {
  if (total === 0) return null;
  assertMoney(part);
  assertMoney(total);
  return Math.round((part / total) * 1000) / 10;
}
