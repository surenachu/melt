import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { QtyComponent } from '../../components/qty/qty.component';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { RawMaterialsService } from '../../services/raw-materials.service';
import { StockInService } from '../../services/stock-in.service';
import { RawMaterial, unitLabel } from '../../models/raw-material';
import { UnitLabelPipe } from '../../pipes/unit-label.pipe';
import { StockIn } from '../../models/stock-in';
import { parseLocal, toIsoDate, todayLocal } from '../../utils/date';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ConfirmService } from '../../services/confirm.service';
import { NotifyService } from '../../services/notify.service';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../utils/pagination';
import { MATERIAL_FORM_PROVIDERS } from '../../utils/material-forms';

@Component({
  selector: 'app-stock-in',
  imports: [
    ReactiveFormsModule,
    CurrencyPipe,
    DatePipe,
    UnitLabelPipe,
    MatPaginatorModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCardModule,
    MatProgressBarModule,
    MatTableModule,
    QtyComponent
  ],
  templateUrl: './stock-in.component.html',
  styleUrl: './stock-in.component.scss',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class StockInComponent implements OnInit {
  private readonly stockIn = inject(StockInService);
  private readonly rawMaterials = inject(RawMaterialsService);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);
  readonly isOwner = inject(AuthService).isOwner;

  // Table columns; Edit / Delete only for the owner.
  readonly columns = computed(() => [
    'date',
    'ingredient',
    'quantity',
    'cost',
    'perUnit',
    'supplier',
    'enteredBy',
    ...(this.isOwner() ? ['actions'] : [])
  ]);
  readonly today = todayLocal();
  readonly maxDate = parseLocal(this.today); // datepicker: no future dates

  readonly materials = signal<RawMaterial[]>([]);
  readonly loading = signal(true); // first load of the page
  readonly error = signal<string | null>(null);

  // Deliveries table: one page at a time, fetched from the database.
  readonly entries = signal<StockIn[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  readonly pageLoading = signal(false);

  // Form state. editingId = null means "adding a new delivery".
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    raw_material_id: [null as number | null, Validators.required],
    quantity: [null as number | null, [Validators.required, Validators.min(0.001)]],
    cost: [null as number | null, [Validators.required, Validators.min(0)]],
    supplier: ['', Validators.maxLength(100)],
    date: [this.maxDate as Date | null, Validators.required] // a Date while editing; saved as 'YYYY-MM-DD'
  });

  // Form values as signals, so the template can show the unit and the
  // per-unit price without calling methods in bindings.
  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  readonly selectedMaterial = computed(() =>
    this.materials().find(m => m.id === this.formValue().raw_material_id) ?? null
  );

  readonly perUnitCost = computed(() => {
    const { quantity, cost } = this.formValue();
    return quantity && quantity > 0 && cost != null ? cost / quantity : null;
  });

  // Active materials only, plus the entry's own material when editing an
  // old delivery of a material that has since been retired.
  readonly materialOptions = computed(() =>
    this.materials().filter(m => m.is_active || m.id === this.formValue().raw_material_id)
  );

  // Previous supplier names, offered as suggestions while typing.
  readonly suppliers = signal<string[]>([]);
  // The suggestions that match what has been typed so far.
  readonly supplierOptions = computed(() => {
    const typed = (this.formValue().supplier ?? '').trim().toLowerCase();
    return typed ? this.suppliers().filter(s => s.toLowerCase().includes(typed)) : this.suppliers();
  });

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [materials, suppliers] = await Promise.all([this.rawMaterials.list(), this.stockIn.suppliers()]);
      this.materials.set(materials);
      this.suppliers.set(suppliers);
      await this.loadPage();
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  /** Fetch the current page of deliveries. */
  async loadPage(): Promise<void> {
    this.pageLoading.set(true);
    this.error.set(null);
    try {
      const { rows, total } = await this.stockIn.listPage(this.pageIndex(), this.pageSize());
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

  startEdit(entry: StockIn): void {
    this.editingId.set(entry.id);
    this.form.reset({
      raw_material_id: entry.raw_material_id,
      quantity: entry.quantity,
      cost: entry.cost,
      supplier: entry.supplier ?? '',
      date: parseLocal(entry.date)
    });
    this.formError.set(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.resetForm();
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.formError.set(null);

    const v = this.form.getRawValue();
    const input = {
      raw_material_id: v.raw_material_id!,
      quantity: v.quantity!,
      cost: v.cost!,
      supplier: v.supplier.trim() || null,
      date: toIsoDate(v.date)
    };

    try {
      const id = this.editingId();
      if (id === null) {
        const created = await this.stockIn.create(input);
        // Show the newest deliveries, where this one appears (if it isn't back-dated).
        this.pageIndex.set(0);
        await this.loadPage();
        this.notify.success(
          `Added ${created.quantity} ${unitLabel(created.raw_materials?.unit, created.quantity)} of ${created.raw_materials?.name ?? 'stock'}.`
        );
      } else {
        const updated = await this.stockIn.update(id, input);
        this.entries.update(list => list.map(e => (e.id === id ? updated : e)));
        this.notify.success('Delivery updated. Stock has been adjusted.');
        this.editingId.set(null);
      }
      this.rememberSupplier(input.supplier);
      this.resetForm();
    } catch (e) {
      this.formError.set((e as Error).message);
    } finally {
      this.saving.set(false);
    }
  }

  async remove(entry: StockIn): Promise<void> {
    const label = `${entry.quantity} ${unitLabel(entry.raw_materials?.unit, entry.quantity)} of ${entry.raw_materials?.name ?? 'stock'} on ${entry.date}`;
    const ok = await this.confirm.ask({
      title: 'Delete delivery?',
      message: `Delete the delivery of ${label}? This also removes it from current stock.`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;

    this.error.set(null);
    try {
      await this.stockIn.remove(entry.id);
      if (this.editingId() === entry.id) this.cancelEdit();
      // Deleting the only row on the last page: step back a page, otherwise
      // we'd ask the database for a page that no longer exists.
      if (this.entries().length === 1 && this.pageIndex() > 0) {
        this.pageIndex.update(i => i - 1);
      }
      await this.loadPage();
      this.notify.success('Delivery deleted.');
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  private rememberSupplier(supplier: string | null): void {
    if (supplier && !this.suppliers().includes(supplier)) {
      this.suppliers.update(list => [...list, supplier].sort());
    }
  }

  // Keep the date (deliveries are often entered in a batch for the same
  // day), clear everything else.
  private resetForm(): void {
    const date = this.form.controls.date.value || this.maxDate;
    this.form.reset({ raw_material_id: null, quantity: null, cost: null, supplier: '', date });
  }
}
