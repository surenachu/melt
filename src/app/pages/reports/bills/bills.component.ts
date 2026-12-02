import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MonthTransaction } from '../../../models/month-report';
import { ReportService } from '../../../services/report.service';
import { PAGE_SIZE_OPTIONS, clientPager } from '../../../utils/pagination';
import { TransactionsTableComponent } from '../transactions-table/transactions-table.component';

// Reports > Bills: every purchase line, expense and salary of the month,
// searchable and filterable. The total under the filters is the sum of
// what is shown.
@Component({
  selector: 'app-report-bills',
  imports: [CurrencyPipe, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatPaginatorModule,
            MatProgressBarModule, MatSelectModule, TransactionsTableComponent],
  templateUrl: './bills.component.html',
  styleUrl: '../reports.component.scss'
})
export class BillsComponent {
  private readonly reports = inject(ReportService);
  readonly month = input.required<string>();

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  private readonly all = signal<MonthTransaction[]>([]);

  readonly search = signal('');
  readonly head = signal<string | null>(null);
  readonly kind = signal<string | null>(null);
  readonly status = signal<string | null>(null);

  readonly heads = computed(() => [...new Set(this.all().map(t => t.head))].sort());
  readonly suppliers = computed(() => new Set(this.all().map(t => t.party).filter(Boolean)).size);

  readonly rows = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.all().filter(t =>
      (!this.head() || t.head === this.head()) &&
      (!this.kind() || t.kind === this.kind()) &&
      (!this.status() || t.bill_status === this.status()) &&
      (!q || [t.party, t.ref, t.description, t.notes, t.head].some(v => v?.toLowerCase().includes(q))));
  });
  readonly total = computed(() => this.rows().reduce((s, t) => s + Number(t.amount), 0));

  readonly pager = clientPager(this.rows);
  readonly pageSizeOptions = PAGE_SIZE_OPTIONS;

  constructor() {
    effect(() => {
      const month = this.month();
      this.load(month);
    });
  }

  async load(month: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.all.set(await this.reports.transactions(month));
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  clear(): void {
    this.search.set('');
    this.head.set(null);
    this.kind.set(null);
    this.status.set(null);
  }
}
