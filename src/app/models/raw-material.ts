// Must match the check constraint on raw_materials.unit in the database.
export const UNITS = ['kg', 'pcs', 'slices', 'L', 'pack', 'bottle', 'box', 'case'] as const;
export type Unit = (typeof UNITS)[number];

// Ingredient groups, used by the monthly workbook and the reports.
export const INGREDIENT_CATEGORIES = ['Meat', 'Bread', 'Dairy', 'Vegetables', 'Oil', 'Sauces & Spices', 'Frozen', 'Grocery',
  'Drinks', 'Drink syrups', 'Packaging', 'Supplies & Cleaning', 'Delivery charges'] as const;

// How each unit is shown on screen. The database keeps the short code
// (e.g. 'pcs'); only the display changes. Use the unitLabel pipe in templates.
const UNIT_LABELS: Record<Unit, { one: string; many: string }> = {
  kg: { one: 'kg', many: 'kg' },
  pcs: { one: 'piece', many: 'pieces' },
  slices: { one: 'slice', many: 'slices' },
  L: { one: 'L', many: 'L' },
  pack: { one: 'pack', many: 'packs' },
  bottle: { one: 'bottle', many: 'bottles' },
  box: { one: 'box', many: 'boxes' },
  case: { one: 'case', many: 'cases' }
};

/** Display name for a unit. Pass count = 1 (or 'one') for the singular. */
export function unitLabel(unit: Unit | null | undefined, count?: number | 'one'): string {
  if (!unit) return '';
  const label = UNIT_LABELS[unit] ?? { one: unit, many: unit };
  return count === 'one' || count === 1 ? label.one : label.many;
}

// One row of public.raw_materials (called "Ingredients" in the UI).
export interface RawMaterial {
  id: number;
  name: string;
  unit: Unit;
  current_stock: number;
  low_stock_threshold: number;
  cost_per_unit: number;
  is_active: boolean;
  // Set by the monthly workbook import (migration 20261129000002); null for older ingredients.
  category?: string | null;
  // Heading its purchases are reported under (Chicken, Beef, Groceries ...); migration 20261202000001.
  report_head?: string | null;
  pack_name?: string | null;
  pack_size?: number | null;
  pack_unit?: string | null;
  // The weekly count must include this one (shown as "Must count").
  // Set in SQL; see migration 20261129000001.
  must_count: boolean;
  created_at: string;
}

// Ingredients tab: an ingredient is defined by its name and unit only.
// New ingredients start with 0 stock; Stock In / a Pantry count add stock.
export type NewRawMaterial = Pick<RawMaterial, 'name' | 'unit'> &
  Partial<Pick<RawMaterial, 'category' | 'pack_name' | 'pack_size' | 'pack_unit' | 'report_head'>>;

// What the owner can change:
//   Ingredients tab -> name, unit, is_active (status)
//   Pantry tab      -> low_stock_threshold (alert level)
// current_stock and cost_per_unit are never sent: database triggers keep
// them up to date.
export type RawMaterialUpdate = Partial<
  Pick<RawMaterial, 'name' | 'unit' | 'is_active' | 'low_stock_threshold' | 'category' | 'pack_name' | 'pack_size' | 'pack_unit' | 'report_head'>
>;
