// Must match the check constraint on raw_materials.unit in the database.
export const UNITS = ['kg', 'pcs', 'slices', 'L'] as const;
export type Unit = (typeof UNITS)[number];

// One row of public.raw_materials (called "Ingredients" in the UI).
export interface RawMaterial {
  id: number;
  name: string;
  unit: Unit;
  current_stock: number;
  low_stock_threshold: number;
  cost_per_unit: number;
  is_active: boolean;
  created_at: string;
}

// Ingredients tab: an ingredient is defined by its name and unit only.
// New ingredients start with 0 stock; Stock In / Stock Count add stock.
export type NewRawMaterial = Pick<RawMaterial, 'name' | 'unit'>;

// What the owner can change:
//   Ingredients tab -> name, unit, is_active (status)
//   Pantry tab      -> low_stock_threshold (alert level)
// current_stock and cost_per_unit are never sent: database triggers keep
// them up to date.
export type RawMaterialUpdate = Partial<Pick<RawMaterial, 'name' | 'unit' | 'is_active' | 'low_stock_threshold'>>;
