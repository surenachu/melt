import { Component, computed, input } from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatTableModule } from '@angular/material/table';
import { StatusChipComponent } from '../../../components/status-chip/status-chip.component';
import { MonthTransaction } from '../../../models/month-report';
import { unitLabel } from '../../../models/raw-material';

// The entries behind a total: purchase lines, expenses, salaries.
// Used by Expenses (click a heading), Compare (both months) and Bills.
// The footer total is the sum of the rows shown, so it can be checked
// against the heading's total.
@Component({
  selector: 'app-transactions-table',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, MatCardModule, MatTableModule, StatusChipComponent],
  templateUrl: './transactions-table.component.html',
  styleUrl: './transactions-table.component.scss'
})
export class TransactionsTableComponent {
  readonly rows = input.required<MonthTransaction[]>();
  /** Show the Heading column (the Bills view lists every heading). */
  readonly showHead = input(false);
  /** Footer with the total of the rows (off when the rows are one page of a longer list). */
  readonly showFooter = input(true);

  readonly columns = computed(() => [
    'date', ...(this.showHead() ? ['head'] : []), 'party', 'ref', 'description', 'qty', 'amount', 'payment', 'status', 'source'
  ]);
  readonly total = computed(() => this.rows().reduce((s, r) => s + Number(r.amount), 0));

  unitText(r: MonthTransaction): string {
    return r.unit ? unitLabel(r.unit as never, r.qty ?? undefined) || r.unit : '';
  }
}
