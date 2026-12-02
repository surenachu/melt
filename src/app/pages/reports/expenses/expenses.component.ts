import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { CurrencyPipe, DecimalPipe, PercentPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { StatusChipComponent } from '../../../components/status-chip/status-chip.component';
import { MonthReport, MonthTransaction, ReportHead } from '../../../models/month-report';
import { unitLabel } from '../../../models/raw-material';
import { ReportService } from '../../../services/report.service';
import { TransactionsTableComponent } from '../transactions-table/transactions-table.component';
import { bar } from '../report-utils';

// Reports > Expenses: every heading of the month (Chicken, Beef, Rent,
// Salaries ...) with its total, number of entries, suppliers and bill
// status. Clicking a heading lists the entries behind it; their sum must
// equal the heading's total (shown as a check).
@Component({
  selector: 'app-report-expenses',
  imports: [CurrencyPipe, DecimalPipe, PercentPipe, MatButtonModule, MatCardModule, MatIconModule, MatProgressBarModule,
            MatTableModule, StatusChipComponent, TransactionsTableComponent],
  templateUrl: './expenses.component.html',
  styleUrl: '../reports.component.scss'
})
export class ExpensesComponent {
  private readonly reports = inject(ReportService);

  readonly report = input.required<MonthReport>();
  readonly month = input.required<string>();
  /** Heading to open (from the address or the Overview). */
  readonly head = input<string | null>(null);
  readonly headChange = output<string | null>();

  readonly headColumns = ['head', 'kind', 'total', 'share', 'entries', 'vendors', 'status'];
  readonly supplierColumns = ['supplier', 'bills', 'billed', 'paid'];
  readonly usageColumns = ['ingredient', 'category', 'qty', 'spend'];

  readonly heads = computed(() => {
    const r = this.report();
    const rows = [...(r.heads ?? [])].sort((a, b) => b.total - a.total);
    return rows.map(h => ({ ...h, share: r.total_spend ? h.total / r.total_spend : 0, bar: bar(h.total, rows[0]?.total ?? 0) }));
  });
  readonly selected = computed<ReportHead | null>(() => this.heads().find(h => h.head === this.head()) ?? null);

  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  private readonly transactions = signal<MonthTransaction[]>([]);
  readonly rows = computed(() => this.transactions().filter(t => t.head === this.head()));
  /** The entries must add up to the heading's total (to the rupee). */
  readonly reconciles = computed(() => {
    const h = this.selected();
    return !h || Math.abs(this.rows().reduce((s, t) => s + Number(t.amount), 0) - h.total) < 1;
  });

  readonly usage = computed(() =>
    this.report().usage.slice(0, 15).map(u => ({ ...u, unitText: unitLabel(u.unit as never, u.qty) || u.unit }))
  );

  constructor() {
    // Load the month's entries when a heading is opened.
    effect(() => {
      const month = this.month();
      if (this.head()) this.load(month);
    });
  }

  async load(month: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.transactions.set(await this.reports.transactions(month));
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  open(head: string | null): void {
    this.headChange.emit(head);
    window.scrollTo({ top: 0 });
  }
}
