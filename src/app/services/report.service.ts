import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { toError } from './supabase-errors';
import { MonthReport, MonthTransaction } from '../models/month-report';

// Monthly analytics, worked out in Postgres by month_report() (owner only).
@Injectable({ providedIn: 'root' })
export class ReportService {
  private readonly supabase = inject(SupabaseService).client;

  /** The report for the month containing `month` ('YYYY-MM-DD'). Null if not allowed. */
  async month(month: string): Promise<MonthReport | null> {
    const { data, error } = await this.supabase.rpc('month_report', { p_month: month });
    if (error) throw toError(error);
    return data as MonthReport | null;
  }

  /** Every purchase line, expense and salary of the month (owner only). Kept for the visit. */
  async transactions(month: string): Promise<MonthTransaction[]> {
    const key = month.slice(0, 7);
    let cached = this.txCache.get(key);
    if (!cached) {
      cached = this.loadTransactions(month);
      this.txCache.set(key, cached);
      cached.catch(() => this.txCache.delete(key)); // let a retry try again
    }
    return cached;
  }

  /** Forget cached transactions (after an upload or undo). */
  clearCache(): void {
    this.txCache.clear();
  }

  private readonly txCache = new Map<string, Promise<MonthTransaction[]>>();

  private async loadTransactions(month: string): Promise<MonthTransaction[]> {
    const { data, error } = await this.supabase.rpc('month_transactions', { p_month: month });
    if (error) throw toError(error);
    return (data as MonthTransaction[]).sort((a, b) => a.date.localeCompare(b.date) || (a.party ?? '').localeCompare(b.party ?? ''));
  }

  /** Months that have an upload, newest first ('YYYY-MM-01'). */
  async monthsWithData(): Promise<string[]> {
    const { data, error } = await this.supabase.from('imports').select('period').order('period', { ascending: false });
    if (error) throw toError(error);
    return [...new Set((data as { period: string }[]).map(r => r.period))];
  }
}
