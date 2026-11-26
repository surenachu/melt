import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DecimalPipe } from '@angular/common';
import { AuthService } from '../../services/auth.service';
import { RawMaterialsService } from '../../services/raw-materials.service';
import { RawMaterial, UNITS } from '../../models/raw-material';

// Ingredients = the master list of what the shop uses (Beef, Buns, ...).
// Stored in the raw_materials table. Every other screen (Stock In, Waste,
// Stock Count, Recipes) picks ingredients from this list.
// Stock levels are shown on the Pantry tab, not here.
@Component({
  selector: 'app-ingredients',
  imports: [ReactiveFormsModule, DecimalPipe],
  templateUrl: './ingredients.component.html',
  styleUrl: './ingredients.component.scss'
})
export class IngredientsComponent implements OnInit {
  private readonly service = inject(RawMaterialsService);
  readonly isOwner = inject(AuthService).isOwner;
  readonly units = UNITS;

  readonly ingredients = signal<RawMaterial[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly showInactive = signal(false);

  readonly visibleIngredients = computed(() =>
    this.showInactive() ? this.ingredients() : this.ingredients().filter(m => m.is_active)
  );

  // Form state. editingId = null means "adding a new ingredient".
  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    unit: ['kg' as RawMaterial['unit'], Validators.required],
    low_stock_threshold: [0, [Validators.required, Validators.min(0)]],
    opening_stock: [0, [Validators.required, Validators.min(0)]], // add only
    is_active: [true] // edit only
  });

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.ingredients.set(await this.service.list());
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.loading.set(false);
    }
  }

  openAdd(): void {
    this.editingId.set(null);
    this.form.reset({ name: '', unit: 'kg', low_stock_threshold: 0, opening_stock: 0, is_active: true });
    this.formError.set(null);
    this.formOpen.set(true);
  }

  openEdit(m: RawMaterial): void {
    this.editingId.set(m.id);
    this.form.reset({
      name: m.name,
      unit: m.unit,
      low_stock_threshold: m.low_stock_threshold,
      opening_stock: 0,
      is_active: m.is_active
    });
    this.formError.set(null);
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
  }

  async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.formError.set(null);
    const v = this.form.getRawValue();
    const name = v.name.trim();
    const byName = (a: RawMaterial, b: RawMaterial) => a.name.localeCompare(b.name);

    try {
      const id = this.editingId();
      if (id === null) {
        const created = await this.service.create({
          name,
          unit: v.unit,
          low_stock_threshold: v.low_stock_threshold,
          current_stock: v.opening_stock
        });
        this.ingredients.update(list => [...list, created].sort(byName));
      } else {
        const updated = await this.service.update(id, {
          name,
          unit: v.unit,
          low_stock_threshold: v.low_stock_threshold,
          is_active: v.is_active
        });
        this.ingredients.update(list => list.map(m => (m.id === id ? updated : m)).sort(byName));
      }
      this.formOpen.set(false);
    } catch (e) {
      this.formError.set((e as Error).message);
    } finally {
      this.saving.set(false);
    }
  }
}
