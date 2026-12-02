import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe, NgTemplateOutlet, PercentPipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MonthReport, MonthTransaction } from '../../../models/month-report';
import { ReportService } from '../../../services/report.service';
import { TransactionsTableComponent } from '../transactions-table/transactions-table.component';
import { CHANNELS, hasOrders, hasSpend, pctChange } from '../report-utils';

type Sort = 'spend' | 'increase' | 'decrease';

/** A value in one month: a number, or null when that month has no data of this kind. */
type Cell = number | null;

interface CompareRow {
  name: string;
  kind: string;
  a: Cell;
  b: Cell;
  diff: number | null; // b - a
  change: number | null; // fraction
  label: string | null; // 'New in B', 'Not in B', 'Not imported'
}

function row(name: string, kind: string, a: Cell, b: Cell, labels: { aName: string; bName: string }): CompareRow {
  let label: string | null = null;
  if (a === null || b === null) label = 'Not imported';
  else if (a === 0 && b !== 0) label = `New in ${labels.bName}`;
  else if (b === 0 && a !== 0) label = `None in ${labels.bName}`;
  return {
    name, kind, a, b,
    diff: a !== null && b !== null ? b - a : null,
    change: a !== null && b !== null ? pctChange(a, b) : null,
    label
  };
}

// Reports > Compare: any two months side by side (read-only: nothing is
// saved). Headline numbers, every spend heading, orders per channel and
// purchase spend per order. A month without that kind of data shows
// "Not imported", never 0. Clicking a heading lists its entries in both months.
@Component({
  selector: 'app-report-compare',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, PercentPipe, NgTemplateOutlet, MatButtonModule, MatButtonToggleModule,
            MatCardModule, MatFormFieldModule, MatIconModule, MatProgressBarModule, MatSelectModule, MatTableModule,
            TransactionsTableComponent],
  templateUrl: './compare.component.html',
  styleUrl: './compare.component.scss'
})
export class CompareComponent {
  private readonly reports = inject(ReportService);

  readonly months = input.required<string[]>();
  readonly a = input.required<string>(); // 'YYYY-MM-01'
  readonly b = input.required<string>();
  readonly head = input<string | null>(null);
  readonly pick = output<{ a: string; b: string }>();
  readonly headChange = output<string | null>();

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly ra = signal<MonthReport | null>(null);
  readonly rb = signal<MonthReport | null>(null);
  readonly sort = signal<Sort>('spend');

  readonly names = computed(() => ({ aName: this.monthName(this.a()), bName: this.monthName(this.b()) }));
  readonly columns = ['name', 'a', 'b', 'diff', 'change'];
  readonly spendA = computed(() => hasSpend(this.ra()));
  readonly spendB = computed(() => hasSpend(this.rb()));
  readonly ordersA = computed(() => hasOrders(this.ra()));
  readonly ordersB = computed(() => hasOrders(this.rb()));

  /** Headline numbers. `up` = is a rise good news? (colours only; numbers carry the meaning). */
  readonly summary = computed(() => {
    const a = this.ra(), b = this.rb();
    if (!a || !b) return [];
    const n = this.names();
    const sales = (r: MonthReport, has: boolean) => (has ? r.net_sales : null);
    const spend = (r: MonthReport, has: boolean) => (has ? r.total_spend : null);
    const orders = (r: MonthReport, has: boolean) => (has ? r.orders : null);
    const avg = (r: MonthReport, has: boolean) => (has && r.orders ? (r.gross_sales ?? r.net_sales) / r.orders : null);
    const sa = a.sales_source !== 'none', sb = b.sales_source !== 'none';
    return [
      { ...row('Net sales (before GST)', 'money', sales(a, sa), sales(b, sb), n), up: true },
      { ...row('Total spend', 'money', spend(a, this.spendA()), spend(b, this.spendB()), n), up: false },
      { ...row('Profit before commission', 'money', sa && this.spendA() ? a.profit_before_commission : null,
               sb && this.spendB() ? b.profit_before_commission : null, n), up: true },
      { ...row('Orders', 'count', orders(a, this.ordersA()), orders(b, this.ordersB()), n), up: true },
      { ...row('Average bill (incl. GST)', 'money', avg(a, this.ordersA()), avg(b, this.ordersB()), n), up: true }
    ];
  });

  /** Every heading in either month. */
  readonly heads = computed(() => {
    const a = this.ra(), b = this.rb();
    if (!a || !b) return [];
    const n = this.names();
    const ha = new Map((a.heads ?? []).map(h => [h.head, h]));
    const hb = new Map((b.heads ?? []).map(h => [h.head, h]));
    const names = [...new Set([...ha.keys(), ...hb.keys()])];
    const rows = names.map(name => {
      const kind = (ha.get(name) ?? hb.get(name))!.kind;
      return row(name, kind, this.spendA() ? ha.get(name)?.total ?? 0 : null, this.spendB() ? hb.get(name)?.total ?? 0 : null, n);
    });
    const by: Record<Sort, (x: CompareRow, y: CompareRow) => number> = {
      spend: (x, y) => Math.max(y.a ?? 0, y.b ?? 0) - Math.max(x.a ?? 0, x.b ?? 0),
      increase: (x, y) => (y.diff ?? -Infinity) - (x.diff ?? -Infinity),
      decrease: (x, y) => (x.diff ?? Infinity) - (y.diff ?? Infinity)
    };
    return rows.sort(by[this.sort()]);
  });

  readonly channels = computed(() => {
    const a = this.ra(), b = this.rb();
    if (!a || !b) return [];
    const n = this.names();
    const pick = (r: MonthReport, has: boolean, ch: string, f: 'orders' | 'gross') =>
      has ? r.channels.find(c => c.channel === ch)?.[f] ?? 0 : null;
    const extra = [...a.channels, ...b.channels].map(c => c.channel).filter(c => !(CHANNELS as readonly string[]).includes(c));
    const names = [...CHANNELS, ...new Set(extra)];
    const rows = names.map(ch => ({
      orders: row(ch, 'count', pick(a, this.ordersA(), ch, 'orders'), pick(b, this.ordersB(), ch, 'orders'), n),
      sales: row(ch, 'money', pick(a, this.ordersA(), ch, 'gross'), pick(b, this.ordersB(), ch, 'gross'), n)
    }));
    const sum = (k: 'orders' | 'sales', m: 'a' | 'b') =>
      rows.some(r => r[k][m] === null) ? null : rows.reduce((s, r) => s + (r[k][m] ?? 0), 0);
    return [...rows, {
      orders: row('Total', 'count', sum('orders', 'a'), sum('orders', 'b'), n),
      sales: row('Total', 'money', sum('sales', 'a'), sum('sales', 'b'), n)
    }];
  });

  /** Purchase spend per order for the biggest purchase headings (an indicator, not food cost). */
  readonly perOrder = computed(() => {
    const a = this.ra(), b = this.rb();
    if (!a || !b) return [];
    const n = this.names();
    const total = (r: MonthReport, head: string) => r.heads?.find(h => h.head === head)?.total ?? 0;
    const per = (r: MonthReport, has: boolean, ordersOk: boolean, head: string) =>
      has && ordersOk && r.orders ? total(r, head) / r.orders : null;
    return this.heads()
      .filter(h => h.kind === 'Purchases')
      .sort((x, y) => Math.max(y.a ?? 0, y.b ?? 0) - Math.max(x.a ?? 0, x.b ?? 0))
      .slice(0, 8)
      .map(h => row(h.name, 'money', per(a, this.spendA(), this.ordersA(), h.name), per(b, this.spendB(), this.ordersB(), h.name), n));
  });

  /** Channel rows for one measure (orders or sales). */
  channelRows(which: 'orders' | 'sales'): CompareRow[] {
    return this.channels().map(c => c[which]);
  }

  // ---- drill-down: one heading's entries in both months
  readonly txLoading = signal(false);
  readonly txError = signal<string | null>(null);
  readonly txA = signal<MonthTransaction[]>([]);
  readonly txB = signal<MonthTransaction[]>([]);

  constructor() {
    effect(() => {
      const a = this.a(), b = this.b();
      this.loadReports(a, b);
    });
    effect(() => {
      const head = this.head(), a = this.a(), b = this.b();
      if (head) this.loadTransactions(head, a, b);
    });
  }

  async loadReports(a: string, b: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [ra, rb] = await Promise.all([this.reports.month(a), this.reports.month(b)]);
      this.ra.set(ra);
      this.rb.set(rb);
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  async loadTransactions(head: string, a: string, b: string): Promise<void> {
    this.txLoading.set(true);
    this.txError.set(null);
    try {
      const [ta, tb] = await Promise.all([this.reports.transactions(a), this.reports.transactions(b)]);
      this.txA.set(ta.filter(t => t.head === head));
      this.txB.set(tb.filter(t => t.head === head));
    } catch (e) {
      this.txError.set((e as Error).message);
    } finally {
      this.txLoading.set(false);
    }
  }

  setMonth(which: 'a' | 'b', value: string): void {
    this.pick.emit(which === 'a' ? { a: value, b: this.b() } : { a: this.a(), b: value });
  }

  swap(): void {
    this.pick.emit({ a: this.b(), b: this.a() });
  }

  open(head: string | null): void {
    this.headChange.emit(head);
    window.scrollTo({ top: 0 });
  }

  private monthName(m: string): string {
    const [y, mo] = m.split('-').map(Number);
    return new Date(y, mo - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
  }
}
