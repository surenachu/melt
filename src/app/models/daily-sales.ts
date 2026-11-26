// One row of public.daily_sales: the day's totals from Petpooja's
// Day End Summary, typed in by hand.
export interface DailySales {
  id: number;
  date: string; // 'YYYY-MM-DD', one entry per day
  net_sales: number; // Day End Summary "Net Sales"
  bill_count: number; // Day End Summary "Count"
  entered_by: string;
  created_at: string;
  // Staff can only read their own profile (RLS), so this is null for
  // other people's entries when a staff member is looking.
  profiles: { full_name: string | null } | null;
}

export type DailySalesInput = Pick<DailySales, 'date' | 'net_sales' | 'bill_count'>;

/** Sales added up over a date range. */
export interface SalesTotals {
  netSales: number;
  bills: number;
  daysEntered: number;
}
