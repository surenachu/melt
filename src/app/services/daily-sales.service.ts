import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { toError } from './supabase-errors';
import { DailySales, DailySalesInput, SalesTotals } from '../models/daily-sales';

const SELECT = '*, profiles(full_name)';
const DUPLICATE = 'Sales for this date are already entered. Edit that entry instead.';

@Injectable({ providedIn: 'root' })
export class DailySalesService {
  private readonly supabase = inject(SupabaseService).client;

  /** One page of days, most recent first, plus the total count (paged in the database). */
  async listPage(pageIndex: number, pageSize: number): Promise<{ rows: DailySales[]; total: number }> {
    const from = pageIndex * pageSize;
    const { data, error, count } = await this.supabase
      .from('daily_sales')
      .select(SELECT, { count: 'exact' })
      .order('date', { ascending: false })
      .range(from, from + pageSize - 1);
    if (error) throw toError(error);
    return { rows: data as DailySales[], total: count ?? 0 };
  }

  /** Net sales and bills added up for start..end (both included). */
  async totals(start: string, end: string): Promise<SalesTotals> {
    const { data, error } = await this.supabase
      .from('daily_sales')
      .select('net_sales, bill_count')
      .gte('date', start)
      .lte('date', end);
    if (error) throw toError(error);
    const rows = data as Pick<DailySales, 'net_sales' | 'bill_count'>[];
    return {
      netSales: rows.reduce((sum, r) => sum + Number(r.net_sales), 0),
      bills: rows.reduce((sum, r) => sum + r.bill_count, 0),
      daysEntered: rows.length
    };
  }

  async create(entry: DailySalesInput): Promise<DailySales> {
    const { data, error } = await this.supabase.from('daily_sales').insert(entry).select(SELECT).single();
    if (error) throw toError(error, DUPLICATE);
    return data as DailySales;
  }

  /** Owner only (enforced by RLS). */
  async update(id: number, entry: DailySalesInput): Promise<DailySales> {
    const { data, error } = await this.supabase
      .from('daily_sales')
      .update(entry)
      .eq('id', id)
      .select(SELECT)
      .single();
    if (error) throw toError(error, DUPLICATE);
    return data as DailySales;
  }

  /** Owner only (enforced by RLS). */
  async remove(id: number): Promise<void> {
    // An RLS-blocked delete removes nothing without an error, so check the count.
    const { data, error } = await this.supabase.from('daily_sales').delete().eq('id', id).select('id');
    if (error) throw toError(error);
    if (!data?.length) throw new Error('Entry not deleted. You may not have permission.');
  }
}
