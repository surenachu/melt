import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { AuthService } from '../../services/auth.service';
import { ConfirmService } from '../../services/confirm.service';
import { DailySalesService } from '../../services/daily-sales.service';
import { NotifyService } from '../../services/notify.service';
import { DailySales } from '../../models/daily-sales';
import { parseLocal, toIsoDate, todayLocal } from '../../utils/date';
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS } from '../../utils/pagination';
import { MATERIAL_FORM_PROVIDERS } from '../../utils/material-forms';

// Daily Sales: each day's Net Sales and bill count, typed in from
// Petpooja's Day End Summary. Used by the Food Cost report.
@Component({
  selector: 'app-daily-sales',
  imports: [
    ReactiveFormsModule,
    CurrencyPipe,
    DatePipe,
    MatPaginatorModule,
    MatButtonModule,
    MatCardModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatTableModule
  ],
  templateUrl: './daily-sales.component.html',
  styleUrl: './daily-sales.component.scss',
  providers: [MATERIAL_FORM_PROVIDERS]
})
export class DailySalesComponent implements OnInit {
  private readonly sales = inject(DailySalesService);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotifyService);
  readonly isOwner = inject(AuthService).isOwner;
  readonly today = todayLocal();
  readonly maxDate = parseLocal(this.today); // datepicker: no future dates

  // Table columns; Edit / Delete only for the owner.
  readonly columns = computed(() => [
    'date',
    'bills',
    'netSales',
    'perBill',
    'enteredBy',
    ...(this.isOwner() ? ['actions'] : [])
  ]);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  // History table, one page at a time from the database.
  readonly entries = signal<DailySales[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  readonly pageLoading = signal(false);

  // Form state. editingId = null means "adding a new day".
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly formError = signal<string | null>(null);

  readonly form = inject(FormBuilder).nonNullable.group({
    date: [this.maxDate as Date | null, Validators.required], // a Date while editing; saved as 'YYYY-MM-DD'
    net_sales: [null as number | null, [Validators.required, Validators.min(0)]],
    bill_count: [null as number | null, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]]
  });

  private readonly formValue = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  readonly avgBill = computed(() => {
    const { net_sales, bill_count } = this.formValue();
    return net_sales != null && bill_count ? net_sales / bill_count : null;
  });

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    await this.loadPage();
    this.loading.set(false);
  }

  async loadPage(): Promise<void> {
    this.pageLoading.set(true);
    this.error.set(null);
    try {
      const { rows, total } = await this.sales.listPage(this.pageIndex(), this.pageSize());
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

  startEdit(entry: DailySales): void {
    this.editingId.set(entry.id);
    this.form.reset({ date: parseLocal(entry.date), net_sales: entry.net_sales, bill_count: entry.bill_count });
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
    const input = { date: toIsoDate(v.date), net_sales: v.net_sales!, bill_count: v.bill_count! };

    try {
      const id = this.editingId();
      if (id === null) {
        await this.sales.create(input);
        this.pageIndex.set(0);
        await this.loadPage();
        this.notify.success(`Sales for ${input.date} saved.`);
      } else {
        const updated = await this.sales.update(id, input);
        this.entries.update(list => list.map(e => (e.id === id ? updated : e)));
        this.notify.success('Sales entry updated.');
        this.editingId.set(null);
      }
      this.resetForm();
    } catch (e) {
      this.formError.set((e as Error).message);
    } finally {
      this.saving.set(false);
    }
  }

  async remove(entry: DailySales): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Delete sales entry?',
      message: `Delete the sales entry for ${entry.date}?`,
      confirmLabel: 'Delete',
      danger: true
    });
    if (!ok) return;

    this.error.set(null);
    try {
      await this.sales.remove(entry.id);
      if (this.editingId() === entry.id) this.cancelEdit();
      if (this.entries().length === 1 && this.pageIndex() > 0) {
        this.pageIndex.update(i => i - 1);
      }
      await this.loadPage();
      this.notify.success('Sales entry deleted.');
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  // Days are usually entered one after another, so clear the numbers and
  // reset the date to today.
  private resetForm(): void {
    this.form.reset({ date: this.maxDate, net_sales: null, bill_count: null });
  }
}
