import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { toError } from './supabase-errors';
import { FoodCostRow } from '../models/food-cost';

// The calculation lives in the database function public.food_cost_report()
// (see the Phase 2 migration). rpc() calls a Postgres function through the
// Data API; only the owner gets rows back.
@Injectable({ providedIn: 'root' })
export class FoodCostService {
  private readonly supabase = inject(SupabaseService).client;

  async report(start: string, end: string): Promise<FoodCostRow[]> {
    const { data, error } = await this.supabase.rpc('food_cost_report', { p_start: start, p_end: end });
    if (error) throw toError(error);
    return data as FoodCostRow[];
  }
}
