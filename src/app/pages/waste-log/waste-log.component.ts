import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { QtyComponent } from '../../components/qty/qty.component';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { AuthService } from '../../services/auth.service';
import { RawMaterialsService } from '../../services/raw-materials.service';
import { WasteLogService } from '../../services/waste-log.service';
import { RawMaterial, unitLabel } from '../../models/raw-material';
import { COMMON_WASTE_REASONS, WasteLog } from '../../models/waste-log';
import { UnitLabelPipe } from '../../pipes/unit-label.pipe';
import { parseLocal, toIsoDate, todayLocal } from '../../utils/date';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../utils/pagination';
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
import { MATERIAL_FORM_PROVIDERS } from '../../utils/material-forms';

// Waste Log: stock thrown away (expired, burnt, dropped...). Saving an entry
// subtracts it from stock via a database trigger. Same layout as Stock In:
// form at the top, history below; owner-only edit/delete.
@Component({
  selector: 'app-waste-log',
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
  templateUrl: './waste-log.component.html',
  styleUrl: './waste-log.component.scss',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class WasteLogComponent implements OnInit {
  private readonly wasteLog = inject(WasteLogService);
  private readonly rawMaterials = inject(RawMaterialsService);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);
  readonly isOwner = inject(AuthService).isOwner;

  // Table columns; Edit / Delete only for the owner.
  readonly columns = computed(() => [
    'date',
    'ingredient',
    'quantity',
    'reason',
    'value',
    'enteredBy',
    ...(this.isOwner() ? ['actions'] : [])
  ]);
  readonly today = todayLocal();
  readonly maxDate = parseLocal(this.today); // datepicker: no future dates

  readonly materials = signal<RawMaterial[]>([]);
  readonly loading = signal(true); // first load of the page
  readonly error = signal<string | null>(null);

  // History table: one page at a time, fetched from the database.
  readonly entries = signal<WasteLog[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  readonly pageLoading = signal(false);

  // Form state. editingId = null means "adding new waste".
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    raw_material_id: [null as number | null, Validators.required],
    quantity: [null as number | null, [Validators.required, Validators.min(0.001)]],
    reason: ['', [Validators.required, Validators.maxLength(200)]],
    date: [this.maxDate as Date | null, Validators.required] // a Date while editing; saved as 'YYYY-MM-DD'
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  // Common reasons that match what has been typed so far.
  readonly reasonOptions = computed(() => {
    const typed = (this.formValue().reason ?? '').trim().toLowerCase();
    return typed ? COMMON_WASTE_REASONS.filter(r => r.toLowerCase().includes(typed)) : COMMON_WASTE_REASONS;
  });

  readonly selectedMaterial = computed(() =>
    this.materials().find(m => m.id === this.formValue().raw_material_id) ?? null
  );

  // Rough value of what's being thrown away, at today's cost per unit.
  readonly estimatedValue = computed(() => {
    const m = this.selectedMaterial();
    const qty = this.formValue().quantity;
    return m && qty && qty > 0 && m.cost_per_unit > 0 ? qty * m.cost_per_unit : null;
  });

  // Active ingredients only, plus the entry's own ingredient when editing
  // an old entry for an ingredient that has since been made inactive.
  readonly materialOptions = computed(() =>
    this.materials().filter(m => m.is_active || m.id === this.formValue().raw_material_id)
  );

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.materials.set(await this.rawMaterials.list());
      await this.loadPage();
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  async loadPage(): Promise<void> {
    this.pageLoading.set(true);
    this.error.set(null);
    try {
      const { rows, total } = await this.wasteLog.listPage(this.pageIndex(), this.pageSize());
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

  startEdit(entry: WasteLog): void {
    this.editingId.set(entry.id);
    this.form.reset({
      raw_material_id: entry.raw_material_id,
      quantity: entry.quantity,
      reason: entry.reason,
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
      reason: v.reason.trim(),
      date: toIsoDate(v.date)
    };

    try {
      const id = this.editingId();
      if (id === null) {
        const created = await this.wasteLog.create(input);
        this.pageIndex.set(0);
        await this.loadPage();
        this.notify.success(
          `Logged ${created.quantity} ${unitLabel(created.raw_materials?.unit, created.quantity)} of ${created.raw_materials?.name ?? 'stock'} as waste.`
        );
      } else {
        const updated = await this.wasteLog.update(id, input);
        this.entries.update(list => list.map(e => (e.id === id ? updated : e)));
        this.notify.success('Waste entry updated. Stock has been adjusted.');
        this.editingId.set(null);
      }
      this.resetForm();
    } catch (e) {
      this.formError.set((e as Error).message);
    } finally {
      this.saving.set(false);
    }
  }

  async remove(entry: WasteLog): Promise<void> {
    const label = `${entry.quantity} ${unitLabel(entry.raw_materials?.unit, entry.quantity)} of ${entry.raw_materials?.name ?? 'stock'} on ${entry.date}`;
    const ok = await this.confirm.ask({
      title: 'Delete waste entry?',
      message: `Delete the waste entry for ${label}? The amount will be added back to stock.`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;

    this.error.set(null);
    try {
      await this.wasteLog.remove(entry.id);
      if (this.editingId() === entry.id) this.cancelEdit();
      if (this.entries().length === 1 && this.pageIndex() > 0) {
        this.pageIndex.update(i => i - 1);
      }
      await this.loadPage();
      this.notify.success('Waste entry deleted.');
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  // Keep the date, clear everything else.
  private resetForm(): void {
    const date = this.form.controls.date.value || this.maxDate;
    this.form.reset({ raw_material_id: null, quantity: null, reason: '', date });
  }
}
