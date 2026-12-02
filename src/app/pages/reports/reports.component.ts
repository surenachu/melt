import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { ReportService } from '../../services/report.service';
import { MonthReport } from '../../models/month-report';
import { MATERIAL_FORM_PROVIDERS } from '../../utils/material-forms';
import { OverviewComponent, ReportView } from './overview/overview.component';
import { ExpensesComponent } from './expenses/expenses.component';
import { OrdersComponent } from './orders/orders.component';
import { CompareComponent } from './compare/compare.component';
import { BillsComponent } from './bills/bills.component';

const VIEWS: ReportView[] = ['overview', 'expenses', 'orders', 'compare', 'bills'];
const isMonth = (v: string | null) => !!v && /^\d{4}-\d{2}$/.test(v);

// Reports (owner only), from the uploads. Two jobs:
//  - one month at a time: Overview | Expenses | Orders | Bills
//  - Compare: any two months side by side (read-only)
// The address holds the view, month(s) and opened heading
// (?view=expenses&month=2026-10&head=Chicken), so refresh and links work.
@Component({
  selector: 'app-reports',
  imports: [DatePipe, RouterLink, MatButtonModule, MatButtonToggleModule, MatFormFieldModule, MatIconModule,
            MatProgressBarModule, MatSelectModule, OverviewComponent, ExpensesComponent, OrdersComponent,
            CompareComponent, BillsComponent],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class ReportsComponent implements OnInit {
  private readonly reports = inject(ReportService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly views = [
    { value: 'overview', label: 'Overview', icon: 'dashboard' },
    { value: 'expenses', label: 'Expenses', icon: 'payments' },
    { value: 'orders', label: 'Orders', icon: 'receipt_long' },
    { value: 'compare', label: 'Compare', icon: 'compare_arrows' },
    { value: 'bills', label: 'Bills', icon: 'list_alt' }
  ] as const;

  private readonly params = toSignal(this.route.queryParamMap, { requireSync: true });
  readonly view = computed<ReportView>(() => {
    const v = this.params().get('view') as ReportView;
    return VIEWS.includes(v) ? v : 'overview';
  });
  readonly head = computed(() => this.params().get('head'));

  readonly months = signal<string[]>([]); // newest first, 'YYYY-MM-01'
  readonly month = computed(() => {
    const m = this.params().get('month');
    return isMonth(m) ? `${m}-01` : this.months()[0] ?? null;
  });
  readonly compareA = computed(() => {
    const m = this.params().get('a');
    return isMonth(m) ? `${m}-01` : this.months()[1] ?? this.months()[0] ?? null;
  });
  readonly compareB = computed(() => {
    const m = this.params().get('b');
    return isMonth(m) ? `${m}-01` : this.months()[0] ?? null;
  });

  readonly loadingMonths = signal(true);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly report = signal<MonthReport | null>(null);
  private loadedMonth: string | null = null;

  async ngOnInit(): Promise<void> {
    try {
      this.months.set(await this.reports.monthsWithData());
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loadingMonths.set(false);
    }
    this.route.queryParamMap.subscribe(() => this.loadMonth());
  }

  /** Loads the selected month's report (not needed for Compare, which loads its own). */
  async loadMonth(force = false): Promise<void> {
    const month = this.month();
    if (!month || this.view() === 'compare' || (!force && month === this.loadedMonth)) return;
    this.loadedMonth = month;
    this.loading.set(true);
    this.error.set(null);
    try {
      this.report.set(await this.reports.month(month));
    } catch (e) {
      this.loadedMonth = null;
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  go(changes: { view?: ReportView; month?: string; head?: string | null; a?: string; b?: string }): void {
    const q: Record<string, string | null> = {};
    if (changes.view !== undefined) {
      q['view'] = changes.view === 'overview' ? null : changes.view;
      q['head'] = null; // a heading belongs to one view
    }
    if (changes.month !== undefined) q['month'] = changes.month.slice(0, 7);
    if (changes.head !== undefined) q['head'] = changes.head;
    if (changes.a !== undefined) q['a'] = changes.a.slice(0, 7);
    if (changes.b !== undefined) q['b'] = changes.b.slice(0, 7);
    this.router.navigate([], { relativeTo: this.route, queryParams: q, queryParamsHandling: 'merge' });
  }

  openHead(head: string): void {
    this.router.navigate([], {
      relativeTo: this.route, queryParams: { view: 'expenses', head }, queryParamsHandling: 'merge'
    });
  }
}
