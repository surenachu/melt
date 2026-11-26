import { Unit } from './raw-material';

// One row of public.stock_in, plus the material and person joined in.
export interface StockIn {
  id: number;
  raw_material_id: number;
  quantity: number;
  cost: number; // TOTAL paid for the delivery
  supplier: string | null;
  date: string; // 'YYYY-MM-DD'
  entered_by: string;
  created_at: string;
  raw_materials: { name: string; unit: Unit } | null;
  // Staff can only read their own profile (RLS), so for entries made by
  // someone else this is null for staff.
  profiles: { full_name: string | null } | null;
}

// What the form sends. entered_by is filled in by the database.
export type StockInInput = Pick<StockIn, 'raw_material_id' | 'quantity' | 'cost' | 'supplier' | 'date'>;
