import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../services/auth.service';
import { RawMaterialsService } from '../../../services/raw-materials.service';
import { StockCountService } from '../../../services/stock-count.service';
import { RawMaterial } from '../../../models/raw-material';
import { LatestCount } from '../../../models/stock-count';
import { UnitLabelPipe } from '../../../pipes/unit-label.pipe';
import { QtyComponent } from '../../../components/qty/qty.component';
import { StatusChipComponent } from '../../../components/status-chip/status-chip.component';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { NotifyService } from '../../../services/notify.service';
import { PAGE_SIZE_OPTIONS, clientPager } from '../../../utils/pagination';
import { MATERIAL_FORM_PROVIDERS } from '../../../utils/material-forms';
import { todayLocal } from '../../../utils/date';
import { countDue } from '../count-due';

type StockStatus = 'negative' | 'low' | 'ok';

// Pantry > On hand: what the app expects is on the shelf. Read-only: stock
// changes only through Stock In, Waste Log and counts. Next to it, the last
// count and the gap it found (counted − expected), so the owner can see how
// fresh and how reliable the number is. The owner sets alert levels here.
@Component({
  selector: 'app-on-hand',
  imports: [
    CurrencyPipe,
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    UnitLabelPipe,
    MatPaginatorModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatCardModule,
    MatProgressBarModule,
    MatTableModule,
    StatusChipComponent,
    QtyComponent
  ],
  templateUrl: './on-hand.component.html',
  styleUrl: './on-hand.component.scss',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class OnHandComponent implements OnInit {
  private readonly service = inject(RawMaterialsService);
  private readonly stockCounts = inject(StockCountService);
  private readonly notify = inject(NotifyService);
  readonly isOwner = inject(AuthService).isOwner;

  /** "Count now" was clicked: the parent switches to the Count view. */
  readonly startCount = output<void>();

  // Table columns; the "Edit alert" column only for the owner.
  readonly columns = computed(() => [
    'name',
    'expected',
    'lastCounted',
    'gap',
    'alertAt',
    'cost',
    'status',
    ...(this.isOwner() ? ['actions'] : [])
  ]);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  private readonly ingredients = signal<RawMaterial[]>([]);
  private readonly latest = signal<LatestCount[]>([]);

  // Active ingredients only, each with its status and last count worked
  // out once here (not in the template).
  readonly rows = computed(() => {
    const lastById = new Map(this.latest().map(c => [c.raw_material_id, c]));
    return this.ingredients()
      .filter(m => m.is_active)
      .map(m => ({ ...m, status: statusOf(m), last: lastById.get(m.id) ?? null }));
  });

  readonly lowCount = computed(() => this.rows().filter(r => r.status !== 'ok').length);
  readonly due = computed(() => countDue(this.latest(), new Set(this.rows().map(r => r.id)), todayLocal()));

  readonly pager = clientPager(this.rows);
  readonly pageSizeOptions = PAGE_SIZE_OPTIONS;

  // Inline editing of the alert level (owner only; RLS enforces it too).
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly editError = signal<string | null>(null);
  readonly alertControl = new FormControl<number | null>(null, [Validators.required, Validators.min(0)]);

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [ingredients, latest] = await Promise.all([
        this.service.list(),
        // Not fatal: if the latest counts can't load (e.g. the 29 Nov
        // migration hasn't been run yet), stock still shows, without them.
        this.stockCounts.latest().catch(e => {
          console.warn('Last counts not loaded:', e);
          return [];
        })
      ]);
      this.ingredients.set(ingredients);
      this.latest.set(latest);
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  startEdit(m: RawMaterial): void {
    this.editingId.set(m.id);
    this.alertControl.reset(m.low_stock_threshold);
    this.editError.set(null);
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.editError.set(null);
  }

  async saveAlert(id: number): Promise<void> {
    if (this.alertControl.invalid) {
      this.alertControl.markAsTouched();
      return;
    }

    this.saving.set(true);
    this.editError.set(null);
    try {
      const updated = await this.service.update(id, { low_stock_threshold: this.alertControl.value! });
      this.ingredients.update(list => list.map(m => (m.id === id ? updated : m)));
      this.editingId.set(null);
      this.notify.success(`Alert level for ${updated.name} saved.`);
    } catch (e) {
      this.editError.set((e as Error).message);
    } finally {
      this.saving.set(false);
    }
  }
}

function statusOf(m: RawMaterial): StockStatus {
  if (m.current_stock < 0) return 'negative';
  if (m.low_stock_threshold > 0 && m.current_stock <= m.low_stock_threshold) return 'low';
  return 'ok';
}
