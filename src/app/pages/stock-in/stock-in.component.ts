import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { RawMaterialsService } from '../../services/raw-materials.service';
import { StockInService } from '../../services/stock-in.service';
import { RawMaterial, unitLabel } from '../../models/raw-material';
import { UnitLabelPipe } from '../../pipes/unit-label.pipe';
import { StockIn } from '../../models/stock-in';
import { todayLocal } from '../../utils/date';

@Component({
  selector: 'app-stock-in',
  imports: [ReactiveFormsModule, DecimalPipe, CurrencyPipe, DatePipe, UnitLabelPipe],
  templateUrl: './stock-in.component.html',
  styleUrl: './stock-in.component.scss'
})
export class StockInComponent implements OnInit {
  private readonly stockIn = inject(StockInService);
  private readonly rawMaterials = inject(RawMaterialsService);
  readonly isOwner = inject(AuthService).isOwner;
  readonly today = todayLocal();

  readonly materials = signal<RawMaterial[]>([]);
  readonly entries = signal<StockIn[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  // Form state. editingId = null means "adding a new delivery".
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);
  readonly success = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    raw_material_id: [null as number | null, Validators.required],
    quantity: [null as number | null, [Validators.required, Validators.min(0.001)]],
    cost: [null as number | null, [Validators.required, Validators.min(0)]],
    supplier: ['', Validators.maxLength(100)],
    date: [this.today, Validators.required]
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
  readonly suppliers = computed(() =>
    [...new Set(this.entries().map(e => e.supplier).filter((s): s is string => !!s))].sort()
  );

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const [materials, entries] = await Promise.all([this.rawMaterials.list(), this.stockIn.listRecent()]);
      this.materials.set(materials);
      this.entries.set(entries);
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  startEdit(entry: StockIn): void {
    this.editingId.set(entry.id);
    this.form.reset({
      raw_material_id: entry.raw_material_id,
      quantity: entry.quantity,
      cost: entry.cost,
      supplier: entry.supplier ?? '',
      date: entry.date
    });
    this.formError.set(null);
    this.success.set(null);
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
    this.success.set(null);

    const v = this.form.getRawValue();
    const input = {
      raw_material_id: v.raw_material_id!,
      quantity: v.quantity!,
      cost: v.cost!,
      supplier: v.supplier.trim() || null,
      date: v.date
    };

    try {
      const id = this.editingId();
      if (id === null) {
        const created = await this.stockIn.create(input);
        this.entries.update(list => [created, ...list]);
        this.success.set(
          `Added ${created.quantity} ${unitLabel(created.raw_materials?.unit, created.quantity)} of ${created.raw_materials?.name ?? 'stock'}.`
        );
      } else {
        const updated = await this.stockIn.update(id, input);
        this.entries.update(list => list.map(e => (e.id === id ? updated : e)));
        this.success.set('Delivery updated. Stock has been adjusted.');
        this.editingId.set(null);
      }
      this.resetForm();
    } catch (e) {
      this.formError.set((e as Error).message);
    } finally {
      this.saving.set(false);
    }
  }

  async remove(entry: StockIn): Promise<void> {
    const label = `${entry.quantity} ${unitLabel(entry.raw_materials?.unit, entry.quantity)} of ${entry.raw_materials?.name ?? 'stock'} on ${entry.date}`;
    if (!confirm(`Delete the delivery of ${label}? This also removes it from current stock.`)) {
      return;
    }

    this.error.set(null);
    try {
      await this.stockIn.remove(entry.id);
      this.entries.update(list => list.filter(e => e.id !== entry.id));
      if (this.editingId() === entry.id) this.cancelEdit();
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  // Keep the date (deliveries are often entered in a batch for the same
  // day), clear everything else.
  private resetForm(): void {
    const date = this.form.controls.date.value || this.today;
    this.form.reset({ raw_material_id: null, quantity: null, cost: null, supplier: '', date });
  }
}
