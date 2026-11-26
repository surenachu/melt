import { Unit } from './raw-material';

// One row of public.waste_log, plus the ingredient and person joined in.
export interface WasteLog {
  id: number;
  raw_material_id: number;
  quantity: number;
  reason: string;
  date: string; // 'YYYY-MM-DD'
  entered_by: string;
  created_at: string;
  // cost_per_unit is today's price, used for an estimated value of the waste.
  raw_materials: { name: string; unit: Unit; cost_per_unit: number } | null;
  // Staff can only read their own profile (RLS), so this is null for
  // entries made by someone else when a staff member is viewing.
  profiles: { full_name: string | null } | null;
}

// What the form sends. entered_by is filled in by the database.
export type WasteLogInput = Pick<WasteLog, 'raw_material_id' | 'quantity' | 'reason' | 'date'>;

// Offered as suggestions in the Reason field (staff can still type anything).
export const COMMON_WASTE_REASONS = [
  'Expired',
  'Spoiled',
  'Burnt / overcooked',
  'Dropped / spilled',
  'Wrong order',
  'Customer return',
  'Quality issue'
];
