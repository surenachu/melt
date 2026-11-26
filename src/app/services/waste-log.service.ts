import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { toError } from './supabase-errors';
import { WasteLog, WasteLogInput } from '../models/waste-log';

const SELECT = '*, raw_materials(name, unit, cost_per_unit), profiles(full_name)';

// Adding, editing and deleting waste all change raw_materials.current_stock
// through the database trigger (private.apply_waste). Nothing here touches
// stock directly.
@Injectable({ providedIn: 'root' })
export class WasteLogService {
  private readonly supabase = inject(SupabaseService).client;

  /** One page of waste entries, most recent first, plus the total count. */
  async listPage(pageIndex: number, pageSize: number): Promise<{ rows: WasteLog[]; total: number }> {
    const from = pageIndex * pageSize;
    const { data, error, count } = await this.supabase
      .from('waste_log')
      .select(SELECT, { count: 'exact' })
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw toError(error);
    return { rows: data as WasteLog[], total: count ?? 0 };
  }

  async create(entry: WasteLogInput): Promise<WasteLog> {
    const { data, error } = await this.supabase.from('waste_log').insert(entry).select(SELECT).single();
    if (error) throw toError(error);
    return data as WasteLog;
  }

  /** Owner only (enforced by RLS). */
  async update(id: number, entry: WasteLogInput): Promise<WasteLog> {
    const { data, error } = await this.supabase
      .from('waste_log')
      .update(entry)
      .eq('id', id)
      .select(SELECT)
      .single();
    if (error) throw toError(error);
    return data as WasteLog;
  }

  /** Owner only (enforced by RLS). */
  async remove(id: number): Promise<void> {
    // An RLS-blocked delete removes nothing without an error, so check the count.
    const { data, error } = await this.supabase.from('waste_log').delete().eq('id', id).select('id');
    if (error) throw toError(error);
    if (!data?.length) throw new Error('Entry not deleted. You may not have permission.');
  }
}
