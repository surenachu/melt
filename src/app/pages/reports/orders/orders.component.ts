import { Component, computed, input } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe, PercentPipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { StatusChipComponent } from '../../../components/status-chip/status-chip.component';
import { MonthReport } from '../../../models/month-report';
import { CHANNELS, bar, hasOrders, hourLabel } from '../report-utils';

// Reports > Orders: orders and sales per channel (Dine In, Swiggy, Zomato,
// Pick Up) with a total, then every trading day split by channel. Counts
// come from Petpooja's order list (cancelled orders left out); a day with
// no orders imported says so instead of showing 0.
@Component({
  selector: 'app-report-orders',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, PercentPipe, MatCardModule, MatIconModule, MatTableModule,
            StatusChipComponent],
  templateUrl: './orders.component.html',
  styleUrl: '../reports.component.scss'
})
export class OrdersComponent {
  readonly report = input.required<MonthReport>();

  readonly hasOrders = computed(() => hasOrders(this.report()));

  /** The four channels always shown (0 if none), plus any other channel Petpooja sends. */
  readonly channelNames = computed(() => {
    const extra = this.report().channels.map(c => c.channel).filter(c => !(CHANNELS as readonly string[]).includes(c));
    return [...CHANNELS, ...extra];
  });

  readonly channels = computed(() => {
    const r = this.report();
    const total = r.channels.reduce((s, c) => s + c.gross, 0);
    const max = Math.max(0, ...r.channels.map(c => c.gross));
    return this.channelNames().map(name => {
      const c = r.channels.find(x => x.channel === name) ?? { channel: name, orders: 0, gross: 0, net: 0, discount: 0 };
      return { ...c, share: total ? c.gross / total : 0, avg: c.orders ? c.gross / c.orders : null, bar: bar(c.gross, max) };
    });
  });
  readonly totals = computed(() => {
    const c = this.channels();
    const orders = c.reduce((s, x) => s + x.orders, 0);
    const gross = c.reduce((s, x) => s + x.gross, 0);
    return { orders, gross, discount: c.reduce((s, x) => s + x.discount, 0), avg: orders ? gross / orders : null };
  });

  readonly channelColumns = ['channel', 'orders', 'gross', 'share', 'avg', 'discount'];
  readonly dayColumns = computed(() => ['date', ...this.channelNames().map((_, i) => 'c' + i), 'total', 'sales', 'purchases']);

  readonly days = computed(() => {
    const r = this.report();
    const byDay = new Map<string, Map<string, number>>();
    for (const cd of r.channel_days ?? []) {
      const m = byDay.get(cd.date) ?? new Map<string, number>();
      m.set(cd.channel, cd.orders);
      byDay.set(cd.date, m);
    }
    const max = Math.max(0, ...r.days.map(x => Math.max(x.sales, x.purchases)));
    return r.days.map(d => ({
      ...d,
      perChannel: this.channelNames().map(c => byDay.get(d.date)?.get(c) ?? 0),
      noOrders: this.hasOrders() && d.source !== 'orders',
      salesBar: bar(d.sales, max),
      buyBar: bar(d.purchases, max),
      weekend: [0, 6].includes(new Date(d.date + 'T00:00').getDay())
    }));
  });

  readonly busiest = computed(() => {
    const h = [...this.report().hours].sort((a, b) => b.orders - a.orders).slice(0, 3);
    return h.map(x => `${hourLabel(x.hour)}–${hourLabel((x.hour + 1) % 24)}`).join(', ');
  });
}
