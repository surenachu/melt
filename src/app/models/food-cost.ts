import { Unit } from './raw-material';

// One row returned by the database function public.food_cost_report().
export interface FoodCostRow {
  raw_material_id: number;
  name: string;
  unit: Unit;
  opening_date: string | null; // latest count before the period
  opening_qty: number | null;
  closing_date: string | null; // latest count inside the period
  closing_qty: number | null;
  bought_qty: number;
  bought_cost: number;
  used_qty: number | null; // null when the ingredient wasn't counted
  used_cost: number; // estimate (= spent) when is_estimate
  is_estimate: boolean;
}
