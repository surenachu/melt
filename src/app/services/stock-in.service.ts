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

  /**
   * One page of deliveries, most recent first, plus the total count.
   * Paging happens in the database: .range(from, to) asks Supabase for
   * just those rows, and count: 'exact' returns how many there are in
   * total (for the paginator), so the browser never loads every delivery.
   */
  async listPage(pageIndex: number, pageSize: number): Promise<{ rows: StockIn[]; total: number }> {
    const from = pageIndex * pageSize;
    const { data, error, count } = await this.supabase
      .from('stock_in')
      .select(SELECT, { count: 'exact' })
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw toError(error);
    return { rows: data as StockIn[], total: count ?? 0 };
  }

  /** Distinct supplier names used before (for the supplier suggestions). */
  async suppliers(): Promise<string[]> {
    const { data, error } = await this.supabase
      .from('stock_in')
      .select('supplier')
      .not('supplier', 'is', null)
      .order('supplier')
      .limit(1000);
    if (error) throw toError(error);
    return [...new Set((data as { supplier: string }[]).map(r => r.supplier))];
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
