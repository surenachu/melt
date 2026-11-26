import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { RawMaterialsService } from '../../services/raw-materials.service';
import { RawMaterial, UNITS } from '../../models/raw-material';
import { UnitLabelPipe } from '../../pipes/unit-label.pipe';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { StatusChipComponent } from '../../components/status-chip/status-chip.component';
import { NotifyService } from '../../services/notify.service';
import { PAGE_SIZE_OPTIONS, clientPager } from '../../utils/pagination';
import { MATERIAL_FORM_PROVIDERS } from '../../utils/material-forms';

// Ingredients = the master list of what the shop uses (Beef, Buns, ...):
// name, unit and status. Stored in the raw_materials table. Every other
// screen (Stock In, Waste, Stock Count, Recipes) picks from this list.
// Inactive ingredients are kept (their history stays intact) but are
// hidden from Pantry and from the entry screens' dropdowns.
// Stock levels and alert levels live on the Pantry tab.
@Component({
  selector: 'app-ingredients',
  imports: [
    ReactiveFormsModule,
    UnitLabelPipe,
    MatPaginatorModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatCardModule,
    MatProgressBarModule,
    MatTableModule,
    StatusChipComponent
  ],
  templateUrl: './ingredients.component.html',
  styleUrl: './ingredients.component.scss',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class IngredientsComponent implements OnInit {
  private readonly service = inject(RawMaterialsService);
  private readonly notify = inject(NotifyService);
  readonly isOwner = inject(AuthService).isOwner;
  readonly units = UNITS;

  // Table columns; the Edit column only for the owner.
  readonly columns = computed(() => ['name', 'unit', 'status', ...(this.isOwner() ? ['actions'] : [])]);

  readonly ingredients = signal<RawMaterial[]>([]);
  readonly pager = clientPager(this.ingredients);
  readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  // Form state. editingId = null means "adding a new ingredient".
  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    unit: ['kg' as RawMaterial['unit'], Validators.required],
    is_active: [true] // shown on Edit only; new ingredients are active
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
    this.form.reset({ name: '', unit: 'kg', is_active: true });
    this.formError.set(null);
    this.formOpen.set(true);
  }

  openEdit(m: RawMaterial): void {
    this.editingId.set(m.id);
    this.form.reset({ name: m.name, unit: m.unit, is_active: m.is_active });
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
        // is_active defaults to true in the database.
        const created = await this.service.create({ name, unit: v.unit });
        this.ingredients.update(list => [...list, created].sort(byName));
        this.notify.success(`${created.name} added.`);
      } else {
        const updated = await this.service.update(id, { name, unit: v.unit, is_active: v.is_active });
        this.ingredients.update(list => list.map(m => (m.id === id ? updated : m)).sort(byName));
        this.notify.success(`${updated.name} updated.`);
      }
      this.formOpen.set(false);
    } catch (e) {
      this.formError.set((e as Error).message);
    } finally {
      this.saving.set(false);
    }
  }
}
