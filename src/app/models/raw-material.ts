// Must match the check constraint on raw_materials.unit in the database.
export const UNITS = ['kg', 'pcs', 'slices', 'L'] as const;
export type Unit = (typeof UNITS)[number];

// One row of public.raw_materials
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

// Fields the owner fills in when adding a material.
// current_stock here is the opening stock; after that, only
// stock in / waste / stock counts change it (via database triggers).
export type NewRawMaterial = Pick<RawMaterial, 'name' | 'unit' | 'low_stock_threshold' | 'current_stock'>;

// Fields the owner can edit later. current_stock and cost_per_unit are
// left out on purpose: the database keeps those up to date.
export type RawMaterialUpdate = Pick<RawMaterial, 'name' | 'unit' | 'low_stock_threshold' | 'is_active'>;
