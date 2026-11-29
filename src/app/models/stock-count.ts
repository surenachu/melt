import { Unit } from './raw-material';

// One row of public.stock_counts, plus the ingredient and person joined in.
export interface StockCount {
  id: number;
  raw_material_id: number;
  counted_quantity: number;
  // Stock the app expected just before the count. Set by the database
  // trigger at the moment the count is saved.
  expected_quantity: number;
  // counted - expected, calculated by the database.
  // Negative = stock missing; positive = more than expected.
  difference: number;
  date: string; // 'YYYY-MM-DD'
  entered_by: string;
  created_at: string;
  raw_materials: { name: string; unit: Unit } | null;
  profiles: { full_name: string | null } | null;
}

// What the count sheet sends for each counted ingredient. expected_quantity,
// difference and entered_by are all filled in by the database.
export type StockCountInput = Pick<StockCount, 'raw_material_id' | 'counted_quantity' | 'date'>;

// One row of the view public.latest_stock_counts: an ingredient's most
// recent count (used for "Last counted" and "Gap" on Pantry).
export type LatestCount = Pick<
  StockCount,
  'raw_material_id' | 'date' | 'counted_quantity' | 'expected_quantity' | 'difference'
>;
