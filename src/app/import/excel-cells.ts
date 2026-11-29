// Small helpers for reading spreadsheet cells. The workbook is read with
// SheetJS as plain rows (arrays of cell values), so a cell can be a number,
// a string, a boolean, or empty. Excel stores dates as "serial numbers"
// (days since 30 Dec 1899), so dates usually arrive as numbers.

/** One sheet = rows of cell values, first row = headers. */
export type Rows = unknown[][];
/** All sheets of a file, by tab name. */
export type SheetRows = Record<string, Rows>;

export function text(v: unknown): string {
  if (v === null || v === undefined) return '';
  return String(v).trim();
}

/** A number from a cell, or null if it's empty / not a number. "1,250.50" and "₹ 120" are accepted. */
export function num(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = text(v).replace(/[₹,\s]/g, '');
  if (s === '' || s === '-') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * A date cell -> 'YYYY-MM-DD', or null. Accepts an Excel serial number,
 * '29-10-2026' / '29/10/2026', '2026-10-29' and '29 Oct 2026'.
 * The serial is converted with UTC maths on purpose: a serial is a calendar
 * day with no time zone, so local time must not shift it.
 */
export function isoDate(v: unknown): string | null {
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 86_400_000));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const s = text(v);
  let m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) return valid(+m[3], +m[2], +m[1]);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})/);
  if (m) {
    const month = MONTHS.indexOf(m[2].toLowerCase()) + 1;
    return month ? valid(+m[3], month, +m[1]) : null;
  }
  return null;
}

/** "10-2026", "10/2026", "Oct 2026" or a date -> first day of that month, 'YYYY-MM-01'. */
export function monthStart(v: unknown): string | null {
  const s = text(v);
  let m = s.match(/^(\d{1,2})[-/](\d{4})$/);
  if (m && +m[1] >= 1 && +m[1] <= 12) return `${m[2]}-${pad(+m[1])}-01`;
  m = s.match(/^([A-Za-z]{3})[a-z]* (\d{4})$/);
  if (m) {
    const month = MONTHS.indexOf(m[1].toLowerCase()) + 1;
    if (month) return `${m[2]}-${pad(month)}-01`;
  }
  const d = isoDate(v);
  return d ? d.slice(0, 8) + '01' : null;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function valid(y: number, m: number, d: number): string | null {
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Normalised header text, for finding columns by name ("Rate (₹, before GST)" -> "rate"). */
export function headerKey(v: unknown): string {
  return text(v).toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9%]+/g, ' ').trim();
}

/**
 * Finds the columns of a table by their header text. Returns a reader for
 * each data row, so the order of columns in the file doesn't matter.
 */
export function columns(headerRow: unknown[]) {
  const index = new Map<string, number>();
  headerRow.forEach((h, i) => {
    const k = headerKey(h);
    if (k && !index.has(k)) index.set(k, i);
  });
  return {
    has: (name: string) => index.has(headerKey(name)),
    get: (row: unknown[], name: string) => {
      const i = index.get(headerKey(name));
      return i === undefined ? undefined : row[i];
    }
  };
}

/** Rounds to paise, the same way the database and the workbook do. */
export function money(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/** The most common value in a list (used to work out which month a file is for). */
export function mostCommon(values: string[]): string | null {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best: string | null = null;
  let bestCount = 0;
  for (const [v, c] of counts) {
    if (c > bestCount) {
      best = v;
      bestCount = c;
    }
  }
  return best;
}
