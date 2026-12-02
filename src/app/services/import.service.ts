import { Injectable, inject } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { toError } from './supabase-errors';
import { SheetRows } from '../import/excel-cells';
import { OrdersPayload, WorkbookPayload } from '../import/import-types';
import { ImportRecord } from '../models/import-record';
import { ReportService } from './report.service';

/** Excel files bigger than this are refused before reading (the October workbook is 0.2 MB). */
const MAX_FILE_MB = 20;

// Monthly uploads. The browser reads the Excel file (SheetJS, loaded only
// when a file is picked) and sends plain rows to the database functions,
// which save everything in one transaction (owner only, enforced by RLS).
@Injectable({ providedIn: 'root' })
export class ImportService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly reports = inject(ReportService);

  /** Reads every tab of an .xlsx file into rows of cell values. */
  async readExcel(file: File): Promise<SheetRows> {
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      throw new Error(`The file is larger than ${MAX_FILE_MB} MB. Is it the right file?`);
    }
    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      throw new Error('Please choose an Excel file (.xlsx).');
    }
    // Dynamic import: the Excel library downloads only when it is needed.
    const XLSX = await import('xlsx');
    let book;
    try {
      book = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    } catch {
      throw new Error('This file could not be read as an Excel workbook.');
    }
    const sheets: SheetRows = {};
    for (const name of book.SheetNames) {
      sheets[name] = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name], { header: 1, raw: true, defval: null });
    }
    return sheets;
  }

  async importWorkbook(payload: WorkbookPayload): Promise<Record<string, number>> {
    const { data, error } = await this.supabase.rpc('import_workbook', { p_payload: payload });
    this.reports.clearCache();
    if (error) throw toError(error);
    return data as Record<string, number>;
  }

  async importOrders(payload: OrdersPayload): Promise<Record<string, number>> {
    const { data, error } = await this.supabase.rpc('import_orders', { p_payload: payload });
    this.reports.clearCache();
    if (error) throw toError(error);
    return data as Record<string, number>;
  }

  async list(): Promise<ImportRecord[]> {
    const { data, error } = await this.supabase
      .from('imports')
      .select('id, kind, file_name, period, counts, uploaded_at')
      .order('uploaded_at', { ascending: false });
    if (error) throw toError(error);
    return data as ImportRecord[];
  }

  /** Removes the upload and every row it added (master lists are kept). */
  async undo(id: number): Promise<void> {
    const { error } = await this.supabase.rpc('undo_import', { p_import_id: id });
    this.reports.clearCache();
    if (error) throw toError(error);
  }
}
