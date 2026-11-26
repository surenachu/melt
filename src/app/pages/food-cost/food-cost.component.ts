import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe, PercentPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { QtyComponent } from '../../components/qty/qty.component';
import { StatusChipComponent } from '../../components/status-chip/status-chip.component';
import { FoodCostService } from '../../services/food-cost.service';
import { DailySalesService } from '../../services/daily-sales.service';
import { FoodCostRow } from '../../models/food-cost';
import { SalesTotals } from '../../models/daily-sales';
import {
  addDays,
  daysInclusive,
  endOfMonth,
  parseLocal,
  startOfMonth,
  startOfWeek,
  toIsoDate,
  todayLocal
} from '../../utils/date';
import { MATERIAL_FORM_PROVIDERS } from '../../utils/material-forms';

type Preset = 'this-week' | 'last-week' | 'this-month' | 'last-month' | 'custom';

interface Period {
  start: string;
  end: string;
}

/** A report row plus display flags worked out once, not in the template. */
interface ReportRow extends FoodCostRow {
  share: number | null; // part of the total food cost (0..1)
  openingLate: boolean; // opening count isn't from the night before the period
  closingEarly: boolean; // closing count isn't from the period's last day
}

interface Summary {
  foodCost: number;
  sales: SalesTotals;
  pct: number | null; // food cost / net sales (0..1)
  perBill: number | null;
}

interface TrendWeek extends Period, Summary {
  estimates: number;
}

const TREND_WEEKS = 6;

function summarise(rows: FoodCostRow[], sales: SalesTotals): Summary {
  const foodCost = rows.reduce((sum, r) => sum + Number(r.used_cost), 0);
  return {
    foodCost,
    sales,
    pct: sales.netSales > 0 ? foodCost / sales.netSales : null,
    perBill: sales.bills > 0 ? foodCost / sales.bills : null
  };
}

@Component({
  selector: 'app-food-cost',
  imports: [
    ReactiveFormsModule,
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    PercentPipe,
    MatButtonModule,
    MatButtonToggleModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    MatTableModule,
    MatTooltipModule,
    QtyComponent,
    StatusChipComponent
  ],
  templateUrl: './food-cost.component.html',
  styleUrl: './food-cost.component.scss',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class FoodCostComponent implements OnInit {
  private readonly foodCost = inject(FoodCostService);
  private readonly dailySales = inject(DailySalesService);
  readonly today = todayLocal();
  readonly maxDate = parseLocal(this.today); // datepicker: no future dates

  readonly reportColumns = ['name', 'opening', 'bought', 'closing', 'used', 'cost', 'share'];
  readonly trendColumns = ['week', 'netSales', 'bills', 'foodCost', 'pct', 'perBill'];

  readonly presets: { value: Preset; label: string }[] = [
    { value: 'last-week', label: 'Last week' },
    { value: 'this-week', label: 'This week' },
    { value: 'last-month', label: 'Last month' },
    { value: 'this-month', label: 'This month' },
    { value: 'custom', label: 'Custom' }
  ];
  readonly preset = signal<Preset>('last-week');
  readonly period = signal<Period>(this.periodFor('last-week'));
  // Custom range picker (only used when preset = custom).
  readonly customRange = new FormGroup({
    start: new FormControl<Date | null>(parseLocal(this.period().start)),
    end: new FormControl<Date | null>(parseLocal(this.period().end))
  });

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  private readonly rawRows = signal<FoodCostRow[]>([]);
  private readonly sales = signal<SalesTotals>({ netSales: 0, bills: 0, daysEntered: 0 });

  readonly summary = computed(() => summarise(this.rawRows(), this.sales()));
  readonly periodDays = computed(() => daysInclusive(this.period().start, this.period().end));

  readonly rows = computed<ReportRow[]>(() => {
    const total = this.summary().foodCost;
    const { start, end } = this.period();
    const nightBefore = addDays(start, -1);
    return this.rawRows().map(r => ({
      ...r,
      share: total > 0 ? Number(r.used_cost) / total : null,
      openingLate: !r.is_estimate && r.opening_date !== nightBefore,
      closingEarly: !r.is_estimate && r.closing_date !== end
    }));
  });

  readonly estimateCount = computed(() => this.rawRows().filter(r => r.is_estimate).length);
  readonly negativeCount = computed(() => this.rawRows().filter(r => r.used_qty !== null && r.used_qty < 0).length);

  readonly trend = signal<TrendWeek[]>([]);
  readonly trendLoading = signal(true);
  readonly trendError = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
    this.loadTrend();
  }

  choosePreset(preset: Preset): void {
    this.preset.set(preset);
    if (preset === 'custom') return; // wait for the user to press Show
    const period = this.periodFor(preset);
    this.period.set(period);
    this.customRange.setValue({ start: parseLocal(period.start), end: parseLocal(period.end) });
    this.load();
  }

  applyCustom(): void {
    const start = toIsoDate(this.customRange.value.start);
    const end = toIsoDate(this.customRange.value.end);
    if (!start || !end || start > end) {
      this.error.set('Choose a start date on or before the end date.');
      return;
    }
    this.period.set({ start, end });
    this.load();
  }

  async load(): Promise<void> {
    const { start, end } = this.period();
    this.loading.set(true);
    this.error.set(null);
    try {
      const [rows, sales] = await Promise.all([this.foodCost.report(start, end), this.dailySales.totals(start, end)]);
      this.rawRows.set(rows);
      this.sales.set(sales);
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  /** The last few complete weeks (Monday to Sunday), newest first. */
  async loadTrend(): Promise<void> {
    this.trendLoading.set(true);
    this.trendError.set(null);
    const lastMonday = addDays(startOfWeek(this.today), -7);
    const weeks: Period[] = Array.from({ length: TREND_WEEKS }, (_, i) => {
      const start = addDays(lastMonday, -7 * i);
      return { start, end: addDays(start, 6) };
    });
    try {
      const results = await Promise.all(
        weeks.map(w => Promise.all([this.foodCost.report(w.start, w.end), this.dailySales.totals(w.start, w.end)]))
      );
      this.trend.set(
        results.map(([rows, sales], i) => ({
          ...weeks[i],
          ...summarise(rows, sales),
          estimates: rows.filter(r => r.is_estimate).length
        }))
      );
    } catch (e) {
      this.trendError.set((e as Error).message);
    } finally {
      this.trendLoading.set(false);
    }
  }

  private periodFor(preset: Exclude<Preset, 'custom'>): Period {
    const thisMonday = startOfWeek(this.today);
    switch (preset) {
      case 'this-week':
        return { start: thisMonday, end: this.today };
      case 'last-week':
        return { start: addDays(thisMonday, -7), end: addDays(thisMonday, -1) };
      case 'this-month':
        return { start: startOfMonth(this.today), end: this.today };
      case 'last-month': {
        const lastDayPrev = addDays(startOfMonth(this.today), -1);
        return { start: startOfMonth(lastDayPrev), end: endOfMonth(lastDayPrev) };
      }
    }
  }
}
