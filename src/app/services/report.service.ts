import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { toError } from './supabase-errors';
import { MonthReport } from '../models/month-report';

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

  /** Months that have an upload, newest first ('YYYY-MM-01'). */
  async monthsWithData(): Promise<string[]> {
    const { data, error } = await this.supabase.from('imports').select('period').order('period', { ascending: false });
    if (error) throw toError(error);
    return [...new Set((data as { period: string }[]).map(r => r.period))];
  }
}
