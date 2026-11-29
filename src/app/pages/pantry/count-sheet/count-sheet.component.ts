import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormArray, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RawMaterialsService } from '../../../services/raw-materials.service';
import { StockCountService } from '../../../services/stock-count.service';
import { RawMaterial } from '../../../models/raw-material';
import { LatestCount, StockCount, StockCountInput } from '../../../models/stock-count';
import { UnitLabelPipe } from '../../../pipes/unit-label.pipe';
import { QtyComponent } from '../../../components/qty/qty.component';
import { StatusChipComponent } from '../../../components/status-chip/status-chip.component';
import { parseLocal, toIsoDate, todayLocal } from '../../../utils/date';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ConfirmService } from '../../../services/confirm.service';
import { NotifyService } from '../../../services/notify.service';
import { MATERIAL_FORM_PROVIDERS } from '../../../utils/material-forms';
import { countDue } from '../count-due';

interface SheetRow {
  ingredient: RawMaterial;
  index: number; // position in the `sheet` FormArray
  counted: number | null; // null = not counted
}

// Pantry > Count: a BLIND count of the shelf.
//  - The sheet shows only ingredient names and boxes, never the expected
//    stock. If staff can see the app's number they tend to type it in
//    instead of weighing, which hides real losses.
//  - "Must count" ingredients (raw_materials.must_count) come first; saving
//    without them asks for confirmation.
//  - Saving resets each ingredient's stock to the counted amount and records
//    expected vs counted (database trigger). Only then is the result shown:
//    expected, counted and difference for each ingredient.
@Component({
  selector: 'app-count-sheet',
  imports: [
    ReactiveFormsModule,
    DatePipe,
    DecimalPipe,
    UnitLabelPipe,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatCardModule,
    MatProgressBarModule,
    MatTableModule,
    QtyComponent,
    StatusChipComponent
  ],
  templateUrl: './count-sheet.component.html',
  styleUrl: './count-sheet.component.scss',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class CountSheetComponent implements OnInit {
  private readonly stockCounts = inject(StockCountService);
  private readonly rawMaterials = inject(RawMaterialsService);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);

  /** "View On hand" was clicked after saving. */
  readonly viewOnHand = output<void>();

  readonly sheetColumns = ['ingredient', 'counted'];
  readonly resultColumns = ['ingredient', 'expected', 'counted', 'difference'];
  // Keep sheet rows (and the input being typed in) when the values change.
  readonly trackSheetRow = (_: number, row: SheetRow) => row.ingredient.id;
  readonly today = todayLocal();
  readonly maxDate = parseLocal(this.today); // datepicker: no future dates

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  private readonly latest = signal<LatestCount[]>([]);

  // ---- Count sheet ----
  readonly sheetIngredients = signal<RawMaterial[]>([]);
  // One control per ingredient, in the same order as sheetIngredients.
  readonly sheet = new FormArray<FormControl<number | null>>([]);
  readonly countDate = new FormControl<Date | null>(this.maxDate, Validators.required);
  private readonly sheetValues = toSignal(this.sheet.valueChanges, { initialValue: [] as (number | null)[] });

  readonly sheetRows = computed<SheetRow[]>(() => {
    const values = this.sheetValues();
    return this.sheetIngredients().map((m, i) => ({ ingredient: m, index: i, counted: values[i] ?? null }));
  });
  readonly filledCount = computed(() => this.sheetRows().filter(r => r.counted !== null).length);
  readonly mustRows = computed(() => this.sheetRows().filter(r => r.ingredient.must_count));
  readonly mustMissing = computed(() => this.mustRows().filter(r => r.counted === null));

  readonly due = computed(() =>
    countDue(this.latest(), new Set(this.sheetIngredients().map(m => m.id)), this.today)
  );

  readonly saving = signal(false);
  readonly sheetError = signal<string | null>(null);

  // ---- After saving: the result (expected vs counted) ----
  readonly result = signal<StockCount[] | null>(null);
  readonly resultDate = signal<string>('');
  readonly resultMismatches = computed(() => (this.result() ?? []).filter(c => c.difference !== 0).length);

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [materials, latest] = await Promise.all([
        this.rawMaterials.list(),
        // Not fatal: without it only the "last count" banner is missing.
        this.stockCounts.latest().catch(e => {
          console.warn('Last counts not loaded:', e);
          return [];
        })
      ]);
      this.buildSheet(materials);
      this.latest.set(latest);
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  /** One empty box per active ingredient; must-count ones first. */
  private buildSheet(materials: RawMaterial[]): void {
    const active = materials
      .filter(m => m.is_active)
      .sort((a, b) => Number(!!b.must_count) - Number(!!a.must_count) || a.name.localeCompare(b.name));
    this.sheet.clear({ emitEvent: false });
    for (const _ of active) {
      this.sheet.push(new FormControl<number | null>(null, Validators.min(0)), { emitEvent: false });
    }
    this.sheetIngredients.set(active);
    this.sheet.updateValueAndValidity(); // one emit, so sheetValues matches the new rows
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
      .filter(r => r.counted !== null)
      .map(r => ({ raw_material_id: r.ingredient.id, counted_quantity: r.counted!, date }));

    if (counts.length === 0) {
      this.sheetError.set('Enter at least one counted amount.');
      return;
    }

    const missing = this.mustMissing();
    if (missing.length > 0) {
      const names = missing.map(r => r.ingredient.name).join(', ');
      const ok = await this.confirm.ask({
        title: 'Must-count items missing',
        message: `${names} ${missing.length === 1 ? 'is' : 'are'} not counted. Food Cost needs these every week. Save anyway?`,
        confirmLabel: 'Save anyway'
      });
      if (!ok) return;
    }

    this.saving.set(true);
    try {
      const saved = await this.stockCounts.createMany(counts);
      this.result.set(saved);
      this.resultDate.set(date);
      this.notify.success(`Saved ${saved.length} count(s).`);
      window.scrollTo({ top: 0 });
    } catch (e) {
      this.sheetError.set((e as Error).message);
    } finally {
      this.saving.set(false);
    }
  }

  /** Back to an empty sheet (after a result). */
  async newCount(): Promise<void> {
    this.result.set(null);
    this.countDate.reset(this.maxDate);
    await this.load();
  }
}
