import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { toError } from './supabase-errors';
import { StockIn, StockInInput } from '../models/stock-in';

// "raw_materials(name, unit)" asks Supabase to join the related row through
// the foreign key, so one request returns the material name with each entry.
const SELECT = '*, raw_materials(name, unit), profiles(full_name)';

// Adding, editing and deleting all change raw_materials.current_stock
// through database triggers. Nothing here touches stock directly.
@Injectable({ providedIn: 'root' })
export class StockInService {
  private readonly supabase = inject(SupabaseService).client;

  /** Most recent deliveries first. */
  async listRecent(limit = 50): Promise<StockIn[]> {
    const { data, error } = await this.supabase
      .from('stock_in')
      .select(SELECT)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) throw toError(error);
    return data as StockIn[];
  }

  async create(entry: StockInInput): Promise<StockIn> {
    const { data, error } = await this.supabase
      .from('stock_in')
      .insert(entry)
      .select(SELECT)
      .single();
    if (error) throw toError(error);
    return data as StockIn;
  }

  /** Owner only (enforced by RLS). */
  async update(id: number, entry: StockInInput): Promise<StockIn> {
    const { data, error } = await this.supabase
      .from('stock_in')
      .update(entry)
      .eq('id', id)
      .select(SELECT)
      .single();
    if (error) throw toError(error);
    return data as StockIn;
  }

  /** Owner only (enforced by RLS). */
  async remove(id: number): Promise<void> {
    // .select() returns the deleted rows. If RLS blocks the delete, Postgres
    // deletes nothing without raising an error, so check the count.
    const { data, error } = await this.supabase.from('stock_in').delete().eq('id', id).select('id');
    if (error) throw toError(error);
    if (!data?.length) throw new Error('Entry not deleted. You may not have permission.');
  }
}
