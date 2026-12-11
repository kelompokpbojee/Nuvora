/**
 * Time helpers for NUVORA.
 *
 * Default timezone is Asia/Jakarta (UTC+7, no DST). Stored timestamps are UTC
 * ISO strings; report boundaries are expressed as local Jakarta dates and
 * converted to UTC explicitly, so month/week boundaries never drift.
 */

export const DEFAULT_TIMEZONE = "Asia/Jakarta";

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" for "now" in Asia/Jakarta. */
export function jakartaToday(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: DEFAULT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Local Jakarta date boundaries -> UTC ISO strings. */
export function dayStartISO(ymd: string): string {
  return new Date(`${ymd}T00:00:00+07:00`).toISOString();
}

export function dayEndISO(ymd: string): string {
  return new Date(`${ymd}T23:59:59.999+07:00`).toISOString();
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export interface DateRange {
  start: string;
  end: string;
  startYMD: string;
  endYMD: string;
  label: string;
}

/** Calendar month in Asia/Jakarta. `month` is 1-based. */
export function monthRange(year: number, month: number): DateRange {
  const m = pad(month);
  const last = lastDayOfMonth(year, month);
  const startYMD = `${year}-${m}-01`;
  const endYMD = `${year}-${m}-${pad(last)}`;
  return {
    start: dayStartISO(startYMD),
    end: dayEndISO(endYMD),
    startYMD,
    endYMD,
    label: new Intl.DateTimeFormat("id-ID", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${startYMD}T12:00:00Z`)),
  };
}

export function currentMonthRange(date = new Date()): DateRange {
  const today = jakartaToday(date);
  const [y, m] = today.split("-").map(Number);
  return monthRange(y, m);
}

/** Monday–Sunday week containing the given Jakarta date. */
export function weekRange(ymd: string): DateRange {
  const base = new Date(`${ymd}T12:00:00+07:00`);
  const jsDay = base.getUTCDay(); // 0=Sun
  const daysFromMonday = (jsDay + 6) % 7;
  const monday = new Date(base.getTime() - daysFromMonday * 86_400_000);
  const sunday = new Date(monday.getTime() + 6 * 86_400_000);
  const fmt = (d: Date) =>
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const startYMD = fmt(monday);
  const endYMD = fmt(sunday);
  return {
    start: dayStartISO(startYMD),
    end: dayEndISO(endYMD),
    startYMD,
    endYMD,
    label: `${startYMD} — ${endYMD}`,
  };
}

/** Year-to-date range in Asia/Jakarta. */
export function yearRange(year: number): DateRange {
  const startYMD = `${year}-01-01`;
  const endYMD = `${year}-12-31`;
  return {
    start: dayStartISO(startYMD),
    end: dayEndISO(endYMD),
    startYMD,
    endYMD,
    label: `Tahun ${year}`,
  };
}

export function addDaysYMD(ymd: string, days: number): string {
  const d = new Date(`${ymd}T12:00:00+07:00`);
  d.setUTCDate(d.getUTCDate() + days);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export type RecurringFrequency = "daily" | "weekly" | "monthly" | "yearly";

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Advance a local date by one interval, clamping end-of-month dates.
 * 31 Jan + 1 month -> 28/29 Feb; 29 Feb + 1 year -> 28 Feb.
 */
export function addIntervalYMD(
  ymd: string,
  frequency: RecurringFrequency,
  count = 1,
): string {
  const [y, m, d] = ymd.split("-").map(Number);
  if (frequency === "daily") return addDaysYMD(ymd, count);
  if (frequency === "weekly") return addDaysYMD(ymd, count * 7);
  if (frequency === "monthly") {
    const absolute = (y * 12 + (m - 1)) + count;
    const targetY = Math.floor(absolute / 12);
    const targetM = (absolute % 12) + 1;
    const day = Math.min(d, daysInMonth(targetY, targetM));
    return `${targetY}-${pad(targetM)}-${pad(day)}`;
  }
  const targetY = y + count;
  const day = Math.min(d, daysInMonth(targetY, m));
  return `${targetY}-${pad(m)}-${pad(day)}`;
}

/** Next scheduled date strictly after `afterYMD`, respecting end date. */
export function nextOccurrence(
  afterYMD: string,
  frequency: RecurringFrequency,
  endYMD?: string | null,
): string | null {
  let candidate = addIntervalYMD(afterYMD, frequency, 1);
  if (candidate <= afterYMD) candidate = addDaysYMD(afterYMD, 1);
  if (endYMD && candidate > endYMD) return null;
  return candidate;
}

/** All due dates from `nextYMD` through `todayYMD` inclusive. */
export function dueDates(
  nextYMD: string,
  todayYMD: string,
  frequency: RecurringFrequency,
  endYMD?: string | null,
  limit = 100,
): string[] {
  const out: string[] = [];
  let cursor = nextYMD;
  while (cursor <= todayYMD && out.length < limit) {
    if (!endYMD || cursor <= endYMD) out.push(cursor);
    const next = nextOccurrence(cursor, frequency, endYMD);
    if (!next || next <= cursor) break;
    cursor = next;
  }
  return out;
}
