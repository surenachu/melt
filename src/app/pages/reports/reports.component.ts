import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe, PercentPipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { StatusChipComponent } from '../../components/status-chip/status-chip.component';
import { ReportService } from '../../services/report.service';
import { MonthReport } from '../../models/month-report';
import { unitLabel } from '../../models/raw-material';
import { MATERIAL_FORM_PROVIDERS } from '../../utils/material-forms';

/** Share of the biggest value, for the little bars (0..100). */
const bar = (value: number, max: number) => (max > 0 ? Math.max(1, Math.round((value / max) * 100)) : 0);

// Reports (owner only): one month's sales vs spend, from the uploads.
// All numbers come from month_report() in the database.
@Component({
  selector: 'app-reports',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, PercentPipe, RouterLink, MatButtonModule, MatCardModule,
            MatFormFieldModule, MatIconModule, MatProgressBarModule, MatSelectModule, MatTableModule, StatusChipComponent],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class ReportsComponent implements OnInit {
  private readonly reports = inject(ReportService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly months = signal<string[]>([]);
  readonly month = signal<string | null>(null); // 'YYYY-MM-01'
  readonly report = signal<MonthReport | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly channelColumns = ['channel', 'orders', 'gross', 'share', 'avg', 'discount'];
  readonly spendColumns = ['name', 'kind', 'total', 'share'];
  readonly checkColumns = ['date', 'supplier', 'bill', 'onBill', 'lines', 'diff'];
  readonly supplierColumns = ['supplier', 'bills', 'billed', 'paid'];
  readonly priceColumns = ['ingredient', 'first', 'last', 'range', 'change'];
  readonly usageColumns = ['ingredient', 'category', 'qty', 'spend'];
  readonly dayColumns = ['date', 'orders', 'sales', 'purchases'];

  /** Food & drink purchases as a share of net sales (purchases, not usage: no stock counts). */
  readonly foodPct = computed(() => {
    const r = this.report();
    return r && r.net_sales > 0 ? r.food_purchases / r.net_sales : null;
  });
  readonly avgBill = computed(() => {
    const r = this.report();
    return r && r.orders > 0 ? (r.gross_sales ?? r.net_sales) / r.orders : null;
  });

  readonly channels = computed(() => {
    const r = this.report();
    if (!r) return [];
    const total = r.channels.reduce((s, c) => s + c.gross, 0);
    return r.channels.map(c => ({ ...c, share: total ? c.gross / total : 0, avg: c.orders ? c.gross / c.orders : 0,
                                  bar: bar(c.gross, r.channels[0]?.gross ?? 0) }));
  });

  readonly spend = computed(() => {
    const r = this.report();
    if (!r) return [];
    const rows = [...r.spend_by_category].sort((a, b) => b.total - a.total);
    return rows.map(s => ({ ...s, share: r.total_spend ? s.total / r.total_spend : 0, bar: bar(s.total, rows[0]?.total ?? 0) }));
  });

  readonly prices = computed(() =>
    (this.report()?.prices ?? []).map(p => ({
      ...p,
      unitLabel: unitLabel(p.unit as never, 'one') || p.unit,
      change: p.first_rate > 0 ? (p.last_rate - p.first_rate) / p.first_rate : null
    }))
  );

  readonly usage = computed(() =>
    (this.report()?.usage ?? []).slice(0, 15).map(u => ({ ...u, unitText: unitLabel(u.unit as never, u.qty) || u.unit }))
  );

  readonly days = computed(() => {
    const d = this.report()?.days ?? [];
    const max = Math.max(0, ...d.map(x => Math.max(x.sales, x.purchases)));
    const fromOrders = this.report()?.sales_source === 'orders';
    return d.map(x => ({ ...x, salesBar: bar(x.sales, max), buyBar: bar(x.purchases, max),
                         notInTotals: fromOrders && x.source === 'daily_sales',
                         weekend: [0, 6].includes(new Date(x.date + 'T00:00').getDay()) }));
  });

  /** Days missing from the order list (their sales aren't in the totals). */
  readonly missingDays = computed(() => this.report()?.days_without_orders ?? []);
  readonly missingSales = computed(() => this.missingDays().reduce((s, d) => s + d.sales, 0));

  readonly busiest = computed(() => {
    const h = [...(this.report()?.hours ?? [])].sort((a, b) => b.orders - a.orders).slice(0, 3);
    return h.map(x => `${this.hourLabel(x.hour)}–${this.hourLabel((x.hour + 1) % 24)}`).join(', ');
  });
  readonly lateNight = computed(() => {
    const h = this.report()?.hours ?? [];
    const total = h.reduce((s, x) => s + x.orders, 0);
    const late = h.filter(x => x.hour < 4).reduce((s, x) => s + x.orders, 0);
    return total ? late / total : null;
  });

  async ngOnInit(): Promise<void> {
    try {
      this.months.set(await this.reports.monthsWithData());
    } catch (e) {
      this.error.set((e as Error).message);
      this.loading.set(false);
      return;
    }
    const wanted = this.route.snapshot.queryParamMap.get('month'); // 'YYYY-MM'
    const start = wanted && /^\d{4}-\d{2}$/.test(wanted) ? `${wanted}-01` : this.months()[0];
    if (!start) {
      this.loading.set(false);
      return;
    }
    await this.show(start);
  }

  async show(month: string): Promise<void> {
    this.month.set(month);
    this.router.navigate([], { relativeTo: this.route, queryParams: { month: month.slice(0, 7) }, replaceUrl: true });
    this.loading.set(true);
    this.error.set(null);
    try {
      this.report.set(await this.reports.month(month));
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  private hourLabel(h: number): string {
    return h === 0 ? '12 am' : h < 12 ? `${h} am` : h === 12 ? '12 pm' : `${h - 12} pm`;
  }
}
