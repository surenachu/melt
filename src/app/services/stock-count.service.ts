import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { toError } from './supabase-errors';
import { LatestCount, StockCount, StockCountInput } from '../models/stock-count';

const SELECT = '*, raw_materials(name, unit), profiles(full_name)';

// Saving a count resets raw_materials.current_stock to the counted amount
// and records what was expected (trigger private.apply_stock_count).
@Injectable({ providedIn: 'root' })
export class StockCountService {
  private readonly supabase = inject(SupabaseService).client;

  /** One page of counts, most recent first, plus the total count. */
  async listPage(pageIndex: number, pageSize: number): Promise<{ rows: StockCount[]; total: number }> {
    const from = pageIndex * pageSize;
    const { data, error, count } = await this.supabase
      .from('stock_counts')
      .select(SELECT, { count: 'exact' })
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw toError(error);
    return { rows: data as StockCount[], total: count ?? 0 };
  }

  /** Each ingredient's most recent count (view latest_stock_counts). */
  async latest(): Promise<LatestCount[]> {
    const { data, error } = await this.supabase.from('latest_stock_counts').select('*');
    if (error) throw toError(error);
    return data as LatestCount[];
  }

  /**
   * Save several counts in one request. Postgres runs a single insert as
   * one transaction: either every count is saved or none are.
   */
  async createMany(counts: StockCountInput[]): Promise<StockCount[]> {
    const { data, error } = await this.supabase.from('stock_counts').insert(counts).select(SELECT);
    if (error) throw toError(error);
    return data as StockCount[];
  }

  /** Owner only (RLS). Correct a counted amount; stock shifts by the correction. */
  async updateCounted(id: number, countedQuantity: number): Promise<StockCount> {
    const { data, error } = await this.supabase
      .from('stock_counts')
      .update({ counted_quantity: countedQuantity })
      .eq('id', id)
      .select(SELECT)
      .single();
    if (error) throw toError(error);
    return data as StockCount;
  }

  /** Owner only (RLS). Undoes the count's reset of stock. */
  async remove(id: number): Promise<void> {
    const { data, error } = await this.supabase.from('stock_counts').delete().eq('id', id).select('id');
    if (error) throw toError(error);
    if (!data?.length) throw new Error('Count not deleted. You may not have permission.');
  }
}
