import { MonthReport } from '../../models/month-report';

/** Share of the biggest value, for the little bars (0..100). */
export function bar(value: number, max: number): number {
  return max > 0 ? Math.max(1, Math.round((value / max) * 100)) : 0;
}

/** Change from a to b as a fraction (0.12 = +12%); null when a is 0 (not comparable). */
export function pctChange(a: number, b: number): number | null {
  return a !== 0 ? (b - a) / Math.abs(a) : null;
}

/** The four Petpooja channels, in the order the owner reads them. */
export const CHANNELS = ['Dine In', 'Swiggy', 'Zomato', 'Pick Up'] as const;

/** Has this month any spend data / order data? (Tells "not imported" apart from a real 0.) */
export function hasSpend(r: MonthReport | null): boolean {
  if (!r) return false;
  return r.coverage ? r.coverage.purchase_lines + r.coverage.expenses + r.coverage.salaries > 0 : r.total_spend > 0;
}

export function hasOrders(r: MonthReport | null): boolean {
  if (!r) return false;
  return r.coverage ? r.coverage.orders > 0 : r.orders > 0;
}

export function hourLabel(h: number): string {
  return h === 0 ? '12 am' : h < 12 ? `${h} am` : h === 12 ? '12 pm' : `${h - 12} pm`;
}

/** 'YYYY-MM-01' of the month before. */
export function previousMonth(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, '0')}-01`;
}
