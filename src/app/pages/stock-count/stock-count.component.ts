import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormArray, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { AuthService } from '../../services/auth.service';
import { RawMaterialsService } from '../../services/raw-materials.service';
import { StockCountService } from '../../services/stock-count.service';
import { RawMaterial } from '../../models/raw-material';
import { StockCount, StockCountInput } from '../../models/stock-count';
import { UnitLabelPipe } from '../../pipes/unit-label.pipe';
import { QtyComponent } from '../../components/qty/qty.component';
import { parseLocal, toIsoDate, todayLocal } from '../../utils/date';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../utils/pagination';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ConfirmService } from '../../services/confirm.service';
import { NotifyService } from '../../services/notify.service';
import { MATERIAL_FORM_PROVIDERS } from '../../utils/material-forms';

interface SheetRow {
  ingredient: RawMaterial;
  index: number; // position in the `sheet` FormArray
  difference: number | null; // null = not counted
}

// Stock Count: a physical check of what's on the shelf.
//  - Count sheet: every active ingredient with its expected stock; staff
//    type the counted amount (blank = not counted) and save them together.
//  - Saving resets each ingredient's stock to the counted amount and records
//    expected vs counted (database trigger), so differences show up.
//  - History below, paged from the database; owner can correct or delete.
@Component({
  selector: 'app-stock-count',
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    DatePipe,
    UnitLabelPipe,
    MatPaginatorModule,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatCardModule,
    MatProgressBarModule,
    MatTableModule,
    QtyComponent
  ],
  templateUrl: './stock-count.component.html',
  styleUrl: './stock-count.component.scss',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class StockCountComponent implements OnInit {
  private readonly stockCounts = inject(StockCountService);
  private readonly rawMaterials = inject(RawMaterialsService);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);
  readonly isOwner = inject(AuthService).isOwner;

  readonly sheetColumns = ['ingredient', 'expected', 'counted', 'difference'];
  readonly historyColumns = computed(() => [
    'date',
    'ingredient',
    'expected',
    'counted',
    'difference',
    'countedBy',
    ...(this.isOwner() ? ['actions'] : [])
  ]);
  // Keep sheet rows (and the input being typed in) when the values change.
  readonly trackSheetRow = (_: number, row: SheetRow) => row.ingredient.id;
  readonly today = todayLocal();
  readonly maxDate = parseLocal(this.today); // datepicker: no future dates

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  // ---- Count sheet ----
  readonly sheetIngredients = signal<RawMaterial[]>([]);
  // One control per ingredient, in the same order as sheetIngredients.
  readonly sheet = new FormArray<FormControl<number | null>>([]);
  readonly countDate = new FormControl<Date | null>(this.maxDate, Validators.required);
  private readonly sheetValues = toSignal(this.sheet.valueChanges, { initialValue: [] as (number | null)[] });

  readonly sheetRows = computed<SheetRow[]>(() => {
    const values = this.sheetValues();
    return this.sheetIngredients().map((m, i) => {
      const counted = values[i] ?? null;
      return { ingredient: m, index: i, difference: counted === null ? null : counted - m.current_stock };
    });
  });
  readonly filledCount = computed(() => this.sheetRows().filter(r => r.difference !== null).length);

  readonly saving = signal(false);
  readonly sheetError = signal<string | null>(null);

  // ---- History ----
  readonly entries = signal<StockCount[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  readonly pageLoading = signal(false);

  // Owner: inline correction of a saved count.
  readonly editingId = signal<number | null>(null);
  readonly editSaving = signal(false);
  readonly editControl = new FormControl<number | null>(null, [Validators.required, Validators.min(0)]);

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      await Promise.all([this.loadSheet(), this.loadPage()]);
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  /** (Re)build the count sheet from current stock levels. */
  private async loadSheet(): Promise<void> {
    const active = (await this.rawMaterials.list()).filter(m => m.is_active);
    this.sheet.clear({ emitEvent: false });
    for (const _ of active) {
      this.sheet.push(new FormControl<number | null>(null, Validators.min(0)), { emitEvent: false });
    }
    this.sheetIngredients.set(active);
    this.sheet.updateValueAndValidity(); // one emit, so sheetValues matches the new rows
  }

  async loadPage(): Promise<void> {
    this.pageLoading.set(true);
    try {
      const { rows, total } = await this.stockCounts.listPage(this.pageIndex(), this.pageSize());
      this.entries.set(rows);
      this.total.set(total);
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.pageLoading.set(false);
    }
  }

  onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
    this.loadPage();
  }

  clearSheet(): void {
    this.sheet.reset();
    this.sheetError.set(null);
  }

  async saveCounts(): Promise<void> {
    this.sheetError.set(null);

    if (this.sheet.invalid || this.countDate.invalid) {
      this.sheet.markAllAsTouched();
      this.sheetError.set('Counts must be 0 or more, and a date is required.');
      return;
    }

    const date = toIsoDate(this.countDate.value);
    const counts: StockCountInput[] = this.sheetRows()
      .filter(r => r.difference !== null)
      .map(r => ({ raw_material_id: r.ingredient.id, counted_quantity: this.sheet.at(r.index).value!, date }));

    if (counts.length === 0) {
      this.sheetError.set('Enter at least one counted amount.');
      return;
    }

    this.saving.set(true);
    try {
      const saved = await this.stockCounts.createMany(counts);
      const withDifference = saved.filter(c => c.difference !== 0).length;
      this.notify.success(
        `Saved ${saved.length} count(s). ` +
          (withDifference === 0 ? 'Everything matched.' : `${withDifference} had a difference — see the history below.`)
      );
      // Stock has been reset to the counts: refresh the sheet and history.
      this.pageIndex.set(0);
      await Promise.all([this.loadSheet(), this.loadPage()]);
    } catch (e) {
      this.sheetError.set((e as Error).message);
    } finally {
      this.saving.set(false);
    }
  }

  // ---- Owner corrections ----
  startEdit(c: StockCount): void {
    this.editingId.set(c.id);
    this.editControl.reset(c.counted_quantity);
  }

  cancelEdit(): void {
    this.editingId.set(null);
  }

  async saveEdit(id: number): Promise<void> {
    if (this.editControl.invalid) {
      this.editControl.markAsTouched();
      return;
    }
    this.editSaving.set(true);
    this.error.set(null);
    try {
      const updated = await this.stockCounts.updateCounted(id, this.editControl.value!);
      this.entries.update(list => list.map(c => (c.id === id ? updated : c)));
      this.editingId.set(null);
      await this.loadSheet(); // stock changed, so expected values on the sheet changed
      this.notify.success('Count corrected. Stock has been adjusted.');
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.editSaving.set(false);
    }
  }

  async remove(c: StockCount): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Delete count?',
      message: `Delete the ${c.raw_materials?.name ?? ''} count from ${c.date}? Stock will go back to what it would have been without this count.`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;

    this.error.set(null);
    try {
      await this.stockCounts.remove(c.id);
      if (this.entries().length === 1 && this.pageIndex() > 0) {
        this.pageIndex.update(i => i - 1);
      }
      await Promise.all([this.loadSheet(), this.loadPage()]);
      this.notify.success('Count deleted.');
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }
}
