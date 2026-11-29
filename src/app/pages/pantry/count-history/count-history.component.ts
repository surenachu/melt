import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { AuthService } from '../../../services/auth.service';
import { StockCountService } from '../../../services/stock-count.service';
import { StockCount } from '../../../models/stock-count';
import { UnitLabelPipe } from '../../../pipes/unit-label.pipe';
import { QtyComponent } from '../../../components/qty/qty.component';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../../utils/pagination';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { ConfirmService } from '../../../services/confirm.service';
import { NotifyService } from '../../../services/notify.service';
import { MATERIAL_FORM_PROVIDERS } from '../../../utils/material-forms';

// Pantry > History: every saved count, newest first, paged from the
// database. The owner can correct a counted amount or delete a count; the
// database trigger adjusts stock either way.
@Component({
  selector: 'app-count-history',
  imports: [
    ReactiveFormsModule,
    DecimalPipe,
    DatePipe,
    UnitLabelPipe,
    MatPaginatorModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatCardModule,
    MatProgressBarModule,
    MatTableModule,
    QtyComponent
  ],
  templateUrl: './count-history.component.html',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class CountHistoryComponent implements OnInit {
  private readonly stockCounts = inject(StockCountService);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);
  readonly isOwner = inject(AuthService).isOwner;

  readonly historyColumns = computed(() => [
    'date',
    'ingredient',
    'expected',
    'counted',
    'difference',
    'countedBy',
    ...(this.isOwner() ? ['actions'] : [])
  ]);

  readonly loading = signal(true); // first load
  readonly error = signal<string | null>(null);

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
    await this.loadPage();
    this.loading.set(false);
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
      await this.loadPage();
      this.notify.success('Count deleted.');
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }
}
