// Dates are passed around as 'YYYY-MM-DD' strings (what Postgres `date`
// columns and <input type="date"> use), always in local time (IST).

// Today's date as 'YYYY-MM-DD' in the browser's local time zone (IST).
// Don't use new Date().toISOString() for this: it gives the UTC date,
// which is still "yesterday" between midnight and 5:30 am in India.
export function todayLocal(): string {
  return formatLocal(new Date());
}

/** A Date as 'YYYY-MM-DD' in local time. */
export function formatLocal(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

/** 'YYYY-MM-DD' -> local Date at midnight (new Date('YYYY-MM-DD') would be UTC). */
export function parseLocal(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Value from a Material datepicker (a Date, or null when empty) ->
 * 'YYYY-MM-DD' for the database. Strings pass through unchanged.
 */
export function toIsoDate(value: Date | string | null | undefined): string {
  if (!value) return '';
  return typeof value === 'string' ? value : formatLocal(value);
}

export function addDays(iso: string, days: number): string {
  const d = parseLocal(iso);
  d.setDate(d.getDate() + days);
  return formatLocal(d);
}

/** Monday of the week containing the date (weeks run Monday to Sunday). */
export function startOfWeek(iso: string): string {
  const day = parseLocal(iso).getDay(); // 0 = Sunday
  return addDays(iso, day === 0 ? -6 : 1 - day);
}

export function startOfMonth(iso: string): string {
  return iso.slice(0, 8) + '01';
}

export function endOfMonth(iso: string): string {
  const d = parseLocal(startOfMonth(iso));
  return formatLocal(new Date(d.getFullYear(), d.getMonth() + 1, 0)); // day 0 = last day of previous month
}

/** Number of days from start to end, both included. */
export function daysInclusive(start: string, end: string): number {
  return Math.round((parseLocal(end).getTime() - parseLocal(start).getTime()) / 86_400_000) + 1;
}
