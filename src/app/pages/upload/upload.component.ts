import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { StatusChipComponent } from '../../components/status-chip/status-chip.component';
import { ImportService } from '../../services/import.service';
import { ConfirmService } from '../../services/confirm.service';
import { NotifyService } from '../../services/notify.service';
import { ImportRecord } from '../../models/import-record';
import { parseWorkbook } from '../../import/workbook-parser';
import { parseOrders } from '../../import/orders-parser';
import { ImportIssue, OrdersResult, WorkbookResult } from '../../import/import-types';

/** How many problems to list before "Show all". */
const ISSUES_SHOWN = 8;

const COUNT_LABELS: Record<string, string> = {
  bills_added: 'bills', bills_skipped: 'bills skipped (already saved)', lines_added: 'bill lines',
  expenses_added: 'expenses', salaries_added: 'salaries', payments_added: 'supplier payments',
  sales_days_added: 'sales days', ingredients_added: 'new ingredients', suppliers_added: 'new suppliers',
  staff_added: 'new staff', orders_added: 'orders', orders_skipped: 'orders skipped (already saved)'
};

// Upload (owner only): the two monthly files.
//  1. Pick a file: it is read in the browser and checked; nothing is saved.
//  2. The preview shows what was found and any problems.
//  3. Import saves it in one go (database function, one transaction).
// Uploads never change Pantry stock. Each upload can be undone.
@Component({
  selector: 'app-upload',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, NgTemplateOutlet, MatButtonModule, MatCardModule, MatIconModule, MatProgressBarModule,
            MatTableModule, StatusChipComponent],
  templateUrl: './upload.component.html',
  styleUrl: './upload.component.scss'
})
export class UploadComponent implements OnInit {
  private readonly imports = inject(ImportService);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);

  // ---- Monthly workbook
  readonly wbFile = signal<string | null>(null);
  readonly wbReading = signal(false);
  readonly wbResult = signal<WorkbookResult | null>(null);
  readonly wbError = signal<string | null>(null);
  readonly wbSaving = signal(false);
  readonly wbShowAll = signal(false);

  // ---- Petpooja order list
  readonly ordFile = signal<string | null>(null);
  readonly ordReading = signal(false);
  readonly ordResult = signal<OrdersResult | null>(null);
  readonly ordError = signal<string | null>(null);
  readonly ordSaving = signal(false);
  readonly ordShowAll = signal(false);

  // ---- History
  readonly history = signal<ImportRecord[]>([]);
  readonly historyLoading = signal(true);
  readonly historyError = signal<string | null>(null);
  readonly historyColumns = ['uploaded', 'kind', 'period', 'file', 'counts', 'actions'];

  readonly wbErrors = computed(() => this.errorsOf(this.wbResult()?.issues));
  readonly ordErrors = computed(() => this.errorsOf(this.ordResult()?.issues));
  readonly wbIssues = computed(() => this.visible(this.wbResult()?.issues, this.wbShowAll()));
  readonly ordIssues = computed(() => this.visible(this.ordResult()?.issues, this.ordShowAll()));
  readonly issuesShown = ISSUES_SHOWN;

  ngOnInit(): void {
    this.loadHistory();
  }

  async loadHistory(): Promise<void> {
    this.historyLoading.set(true);
    this.historyError.set(null);
    try {
      this.history.set(await this.imports.list());
    } catch (e) {
      this.historyError.set((e as Error).message);
    } finally {
      this.historyLoading.set(false);
    }
  }

  async pickWorkbook(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = ''; // so picking the same file again still triggers a change
    if (!file) return;
    this.wbFile.set(file.name);
    this.wbResult.set(null);
    this.wbError.set(null);
    this.wbShowAll.set(false);
    this.wbReading.set(true);
    try {
      this.wbResult.set(parseWorkbook(await this.imports.readExcel(file), file.name));
    } catch (e) {
      this.wbError.set((e as Error).message);
    } finally {
      this.wbReading.set(false);
    }
  }

  async pickOrders(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.ordFile.set(file.name);
    this.ordResult.set(null);
    this.ordError.set(null);
    this.ordShowAll.set(false);
    this.ordReading.set(true);
    try {
      this.ordResult.set(parseOrders(await this.imports.readExcel(file), file.name));
    } catch (e) {
      this.ordError.set((e as Error).message);
    } finally {
      this.ordReading.set(false);
    }
  }

  async importWorkbook(): Promise<void> {
    const payload = this.wbResult()?.payload;
    if (!payload) return;
    this.wbSaving.set(true);
    this.wbError.set(null);
    try {
      const counts = await this.imports.importWorkbook(payload);
      this.notify.success(`Workbook imported: ${this.describe(counts)}.`);
      this.wbResult.set(null);
      this.wbFile.set(null);
      await this.loadHistory();
    } catch (e) {
      this.wbError.set((e as Error).message);
    } finally {
      this.wbSaving.set(false);
    }
  }

  async importOrders(): Promise<void> {
    const payload = this.ordResult()?.payload;
    if (!payload) return;
    this.ordSaving.set(true);
    this.ordError.set(null);
    try {
      const counts = await this.imports.importOrders(payload);
      this.notify.success(`Order list imported: ${this.describe(counts)}.`);
      this.ordResult.set(null);
      this.ordFile.set(null);
      await this.loadHistory();
    } catch (e) {
      this.ordError.set((e as Error).message);
    } finally {
      this.ordSaving.set(false);
    }
  }

  async undo(r: ImportRecord): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Undo this upload?',
      message: `Remove "${r.file_name}" and everything it added (${this.describe(r.counts)})? Ingredients, suppliers and staff it added are kept.`,
      confirmLabel: 'Undo upload',
      danger: true
    });
    if (!ok) return;
    this.historyError.set(null);
    try {
      await this.imports.undo(r.id);
      this.notify.success('Upload removed.');
      await this.loadHistory();
    } catch (e) {
      this.historyError.set((e as Error).message);
    }
  }

  openReports(period: string): void {
    this.router.navigate(['/reports'], { queryParams: { month: period.slice(0, 7) } });
  }

  /** "160 bills, 386 bill lines, 68 expenses" (zero counts left out). */
  describe(counts: Record<string, number>): string {
    const parts = Object.entries(counts)
      .filter(([k, v]) => k !== 'import_id' && v > 0)
      .map(([k, v]) => `${v.toLocaleString('en-IN')} ${COUNT_LABELS[k] ?? k}`);
    return parts.length ? parts.join(', ') : 'nothing new';
  }

  private errorsOf(issues: ImportIssue[] | undefined): number {
    return (issues ?? []).filter(i => i.level === 'error').length;
  }

  /** Errors first, then warnings; only the first few unless "Show all". */
  private visible(issues: ImportIssue[] | undefined, all: boolean): ImportIssue[] {
    const sorted = [...(issues ?? [])].sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1));
    return all ? sorted : sorted.slice(0, ISSUES_SHOWN);
  }
}
