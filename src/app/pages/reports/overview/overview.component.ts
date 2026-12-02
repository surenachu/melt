import { Component, computed, input, output } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe, PercentPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { StatusChipComponent } from '../../../components/status-chip/status-chip.component';
import { MonthReport } from '../../../models/month-report';
import { unitLabel } from '../../../models/raw-material';
import { bar, hourLabel } from '../report-utils';

export type ReportView = 'overview' | 'expenses' | 'orders' | 'compare' | 'bills';

// Reports > Overview: one screen for the month. Headline numbers, warnings,
// sales by channel, the biggest spend headings, bill checks, price changes.
// Headings and channels link to the Expenses and Orders views.
@Component({
  selector: 'app-report-overview',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, PercentPipe, MatButtonModule, MatCardModule, MatIconModule,
            MatTableModule, StatusChipComponent],
  templateUrl: './overview.component.html',
  styleUrl: '../reports.component.scss'
})
export class OverviewComponent {
  readonly report = input.required<MonthReport>();
  readonly openView = output<ReportView>();
  /** A heading was clicked: show its bills in the Expenses view. */
  readonly openHead = output<string>();

  readonly channelColumns = ['channel', 'orders', 'gross', 'share', 'avg', 'discount'];
  readonly headColumns = ['name', 'kind', 'total', 'share'];
  readonly checkColumns = ['date', 'supplier', 'bill', 'onBill', 'lines', 'diff'];
  readonly priceColumns = ['ingredient', 'first', 'last', 'range', 'change'];

  /** Food & drink purchases as a share of net sales (purchases, not usage: no stock counts). */
  readonly foodPct = computed(() => {
    const r = this.report();
    return r.net_sales > 0 ? r.food_purchases / r.net_sales : null;
  });
  readonly avgBill = computed(() => {
    const r = this.report();
    return r.orders > 0 ? (r.gross_sales ?? r.net_sales) / r.orders : null;
  });

  readonly channels = computed(() => {
    const r = this.report();
    const total = r.channels.reduce((s, c) => s + c.gross, 0);
    return r.channels.map(c => ({ ...c, share: total ? c.gross / total : 0, avg: c.orders ? c.gross / c.orders : 0,
                                  bar: bar(c.gross, r.channels[0]?.gross ?? 0) }));
  });

  /** Top 6 headings (falls back to the old categories before migration 20261202000001). */
  readonly topHeads = computed(() => {
    const r = this.report();
    const heads = r.heads ?? r.spend_by_category.map(c => ({ head: c.name, kind: c.kind, total: c.total }));
    const rows = [...heads].sort((a, b) => b.total - a.total).slice(0, 6);
    return rows.map(h => ({ ...h, share: r.total_spend ? h.total / r.total_spend : 0, bar: bar(h.total, rows[0]?.total ?? 0) }));
  });

  readonly prices = computed(() =>
    this.report().prices.map(p => ({
      ...p,
      unitLabel: unitLabel(p.unit as never, 'one') || p.unit,
      change: p.first_rate > 0 ? (p.last_rate - p.first_rate) / p.first_rate : null
    }))
  );

  /** Days missing from the order list (their sales aren't in the totals). */
  readonly missingDays = computed(() => this.report().days_without_orders ?? []);
  readonly missingSales = computed(() => this.missingDays().reduce((s, d) => s + d.sales, 0));

  readonly busiest = computed(() => {
    const h = [...this.report().hours].sort((a, b) => b.orders - a.orders).slice(0, 3);
    return h.map(x => `${hourLabel(x.hour)}–${hourLabel((x.hour + 1) % 24)}`).join(', ');
  });
  readonly lateNight = computed(() => {
    const h = this.report().hours;
    const total = h.reduce((s, x) => s + x.orders, 0);
    const late = h.filter(x => x.hour < 4).reduce((s, x) => s + x.orders, 0);
    return total ? late / total : null;
  });
}
