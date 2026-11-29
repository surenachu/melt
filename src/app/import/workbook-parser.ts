import { Rows, SheetRows, columns, isoDate, money, monthStart, mostCommon, num, text } from './excel-cells';
import {
  EXPENSE_CATEGORIES,
  INGREDIENT_UNITS,
  ImportIssue,
  PAYMENT_MODES,
  PurchaseBill,
  STAFF_TEAMS,
  WorkbookPayload,
  WorkbookResult
} from './import-types';

// Reads the monthly workbook (samples/Melt KNK - Monthly Template.xlsx).
// Columns are found by their header text, so moving a column is fine.
// Grey (calculated) columns are ignored: amounts are worked out again
// from Qty x Rate here and in the database, so a stale formula can't
// change the numbers.

const TABS = {
  purchases: 'Purchases',
  billTotals: 'Bill Totals',
  payments: 'Supplier Payments',
  expenses: 'Expenses',
  salaries: 'Salaries',
  sales: 'Daily Sales',
  ingredients: 'Ingredients',
  suppliers: 'Suppliers',
  staff: 'Staff'
};

/** Same rounding as purchase_lines.line_total in the database. */
export function lineTotal(qty: number, rate: number, gstRate: number): number {
  return money(qty * rate + money(qty * rate * gstRate));
}

export function parseWorkbook(sheets: SheetRows, fileName: string): WorkbookResult {
  const issues: ImportIssue[] = [];
  const error = (tab: string, row: number | null, message: string) => issues.push({ level: 'error', tab, row, message });
  const warn = (tab: string, row: number | null, message: string) => issues.push({ level: 'warning', tab, row, message });
  const totals = { purchases: 0, expenses: 0, salaries: 0, payments: 0, sales: 0, lines: 0 };

  if (!sheets[TABS.purchases] && !sheets[TABS.expenses]) {
    error('File', null, 'This is not the monthly workbook: it has no "Purchases" or "Expenses" tab.');
    return { payload: null, issues, totals };
  }

  /** Data rows of a tab with their Excel row numbers; empty and EXAMPLE rows are skipped. */
  function table(tab: string, required: string[], keyColumns: string[]) {
    const rows: Rows = sheets[tab] ?? [];
    if (rows.length === 0) return { col: columns([]), rows: [] as { n: number; r: unknown[] }[] };
    const col = columns(rows[0]);
    const missing = required.filter(h => !col.has(h));
    if (missing.length) {
      error(tab, 1, `Missing column(s): ${missing.join(', ')}.`);
      return { col, rows: [] };
    }
    const data = rows
      .map((r, i) => ({ n: i + 1, r }))
      .slice(1)
      .filter(({ r }) => keyColumns.some(k => text(col.get(r, k)) !== ''))
      .filter(({ r }) => !text(col.get(r, 'Notes')).toUpperCase().startsWith('EXAMPLE'));
    return { col, rows: data };
  }

  const pay = (tab: string, n: number, v: unknown): string => {
    const s = text(v) || 'Not stated';
    const match = PAYMENT_MODES.find(p => p.toLowerCase() === s.toLowerCase());
    if (!match) warn(tab, n, `Payment "${s}" is not one of ${PAYMENT_MODES.join(', ')}; saved as "Not stated".`);
    return match ?? 'Not stated';
  };

  // ---- Master lists
  const ing = table(TABS.ingredients, ['Ingredient', 'Base Unit'], ['Ingredient']);
  const ingredients: WorkbookPayload['ingredients'] = [];
  const ingredientUnit = new Map<string, string>();
  for (const { n, r } of ing.rows) {
    const name = text(ing.col.get(r, 'Ingredient'));
    const unit = text(ing.col.get(r, 'Base Unit'));
    const unitMatch = INGREDIENT_UNITS.find(u => u.toLowerCase() === unit.toLowerCase());
    if (!unitMatch) {
      error(TABS.ingredients, n, `"${name}": base unit "${unit}" must be one of ${INGREDIENT_UNITS.join(', ')}.`);
      continue;
    }
    ingredientUnit.set(name.toLowerCase(), unitMatch);
    ingredients.push({
      name,
      category: text(ing.col.get(r, 'Category')) || null,
      unit: unitMatch,
      pack_name: text(ing.col.get(r, 'Buying Pack')) || null,
      pack_size: num(ing.col.get(r, 'Pack Size')),
      pack_unit: text(ing.col.get(r, 'Pack Size Unit')) || null,
      must_count: text(ing.col.get(r, 'Must Count')).toLowerCase() === 'yes'
    });
  }

  const sup = table(TABS.suppliers, ['Supplier'], ['Supplier']);
  const suppliers: WorkbookPayload['suppliers'] = sup.rows.map(({ r }) => ({
    name: text(sup.col.get(r, 'Supplier')),
    supplies: text(sup.col.get(r, 'Supplies')) || null,
    bill_type: text(sup.col.get(r, 'Bill Type')) || null,
    usual_payment: text(sup.col.get(r, 'Usual Payment')) || null,
    notes: text(sup.col.get(r, 'Notes')) || null
  }));
  const supplierNames = new Set(suppliers.map(s => s.name.toLowerCase()));

  const st = table(TABS.staff, ['Name'], ['Name']);
  const staff: WorkbookPayload['staff'] = [];
  for (const { n, r } of st.rows) {
    const team = text(st.col.get(r, 'Team')) || 'KNK';
    const teamMatch = STAFF_TEAMS.find(t => t.toLowerCase() === team.toLowerCase());
    if (!teamMatch) warn(TABS.staff, n, `Team "${team}" is not one of ${STAFF_TEAMS.join(', ')}; saved as "Other".`);
    staff.push({
      name: text(st.col.get(r, 'Name')),
      team: teamMatch ?? 'Other',
      role: text(st.col.get(r, 'Role')) || null,
      monthly_salary: num(st.col.get(r, 'Monthly Salary')) ?? 0
    });
  }
  const staffNames = new Set(staff.map(s => s.name.toLowerCase()));

  // ---- Purchases -> bills
  const pu = table(TABS.purchases, ['Date', 'Supplier', 'Bill No', 'Ingredient', 'Qty', 'Rate'], ['Supplier', 'Ingredient', 'Qty']);
  const bills = new Map<string, PurchaseBill>();
  const purchaseMonths: string[] = [];
  for (const { n, r } of pu.rows) {
    const date = isoDate(pu.col.get(r, 'Date'));
    const supplier = text(pu.col.get(r, 'Supplier'));
    const billNo = text(pu.col.get(r, 'Bill No'));
    const ingredient = text(pu.col.get(r, 'Ingredient'));
    const qty = num(pu.col.get(r, 'Qty'));
    const rate = num(pu.col.get(r, 'Rate'));
    let gst = num(pu.col.get(r, 'GST %')) ?? 0;
    if (gst > 1) gst = gst / 100; // typed as 5 instead of 5%

    const problems = [
      !date && 'a date',
      !supplier && 'a supplier',
      !billNo && 'a bill number',
      !ingredient && 'an ingredient',
      !(qty && qty > 0) && 'a quantity above 0',
      (rate === null || rate < 0) && 'a rate'
    ].filter(Boolean);
    if (problems.length) {
      error(TABS.purchases, n, `Needs ${problems.join(', ')}.`);
      continue;
    }
    if (gst > 0.28) {
      error(TABS.purchases, n, `GST ${Math.round(gst * 100)}% is too high.`);
      continue;
    }
    if (!supplierNames.has(supplier.toLowerCase())) {
      warn(TABS.purchases, n, `Supplier "${supplier}" is not in the Suppliers tab (fine only if it was added in an earlier month).`);
    }
    if (!ingredientUnit.has(ingredient.toLowerCase())) {
      warn(TABS.purchases, n, `Ingredient "${ingredient}" is not in the Ingredients tab (fine only if it already exists in the app).`);
    }

    const key = `${supplier.toLowerCase()}|${billNo}`;
    let bill = bills.get(key);
    if (!bill) {
      bill = { supplier, bill_no: billNo, date: date!, total_on_bill: null, notes: null, lines: [], lines_total: 0 };
      bills.set(key, bill);
    }
    bill.lines.push({
      item_name: text(pu.col.get(r, 'Item')) || ingredient,
      ingredient,
      qty: qty!,
      unit: text(pu.col.get(r, 'Unit')) || ingredientUnit.get(ingredient.toLowerCase()) || 'pcs',
      rate: rate!,
      gst_rate: gst,
      payment_mode: pay(TABS.purchases, n, pu.col.get(r, 'Payment')),
      notes: text(pu.col.get(r, 'Notes')) || null
    });
    const total = lineTotal(qty!, rate!, gst);
    bill.lines_total = money(bill.lines_total + total);
    totals.purchases = money(totals.purchases + total);
    totals.lines++;
    purchaseMonths.push(date!.slice(0, 8) + '01');
  }

  // ---- Bill Totals: the total written on each paper bill
  const bt = table(TABS.billTotals, ['Supplier', 'Bill No', 'Total on Paper Bill'], ['Supplier', 'Bill No']);
  for (const { n, r } of bt.rows) {
    const supplier = text(bt.col.get(r, 'Supplier'));
    const billNo = text(bt.col.get(r, 'Bill No'));
    const bill = bills.get(`${supplier.toLowerCase()}|${billNo}`);
    if (!bill) {
      warn(TABS.billTotals, n, `Bill ${billNo} (${supplier}) has no item lines in Purchases.`);
      continue;
    }
    bill.total_on_bill = num(bt.col.get(r, 'Total on Paper Bill'));
    bill.notes = text(bt.col.get(r, 'Notes')) || null;
    if (bill.total_on_bill !== null && Math.abs(bill.total_on_bill - bill.lines_total) > 1) {
      warn(TABS.billTotals, n,
        `Bill ${billNo} (${supplier}): paper bill says ₹${fmt(bill.total_on_bill)}, items add up to ₹${fmt(bill.lines_total)}.`);
    }
  }

  // ---- Supplier payments
  const sp = table(TABS.payments, ['Date', 'Supplier', 'Amount'], ['Supplier', 'Amount']);
  const payments: WorkbookPayload['payments'] = [];
  for (const { n, r } of sp.rows) {
    const date = isoDate(sp.col.get(r, 'Date'));
    const amount = num(sp.col.get(r, 'Amount'));
    const supplier = text(sp.col.get(r, 'Supplier'));
    if (!date || !supplier || !(amount && amount > 0)) {
      error(TABS.payments, n, 'Needs a date, a supplier and an amount above 0.');
      continue;
    }
    payments.push({ date, supplier, amount, mode: pay(TABS.payments, n, sp.col.get(r, 'Payment')),
                    reference: text(sp.col.get(r, 'Reference')) || null, notes: text(sp.col.get(r, 'Notes')) || null });
    totals.payments = money(totals.payments + amount);
  }

  // ---- Expenses
  const ex = table(TABS.expenses, ['For Month', 'Category', 'Amount'], ['Category', 'Amount']);
  const expenses: WorkbookPayload['expenses'] = [];
  const expenseMonths: string[] = [];
  for (const { n, r } of ex.rows) {
    const forMonth = monthStart(ex.col.get(r, 'For Month'));
    const category = text(ex.col.get(r, 'Category'));
    const catMatch = EXPENSE_CATEGORIES.find(c => c.toLowerCase() === category.toLowerCase());
    const amount = num(ex.col.get(r, 'Amount'));
    if (!forMonth || !catMatch || amount === null || amount < 0) {
      error(TABS.expenses, n, !catMatch
        ? `Category "${category}" must be one of ${EXPENSE_CATEGORIES.join(', ')}.`
        : 'Needs a For Month (like 10-2026) and an amount.');
      continue;
    }
    const paidRaw = ex.col.get(r, 'Paid On');
    const paidOn = isoDate(paidRaw);
    if (text(paidRaw) && !paidOn) warn(TABS.expenses, n, `"Paid On" ${text(paidRaw)} is not a date; left empty.`);
    expenses.push({ paid_on: paidOn, for_month: forMonth, category: catMatch, description: text(ex.col.get(r, 'Description')) || null,
                    amount, mode: pay(TABS.expenses, n, ex.col.get(r, 'Payment')), paid_to: text(ex.col.get(r, 'Paid To')) || null,
                    notes: text(ex.col.get(r, 'Notes')) || null });
    totals.expenses = money(totals.expenses + amount);
    expenseMonths.push(forMonth);
  }

  // ---- Salaries
  const sa = table(TABS.salaries, ['Month', 'Staff', 'Paid Amount'], ['Staff', 'Paid Amount']);
  const salaries: WorkbookPayload['salaries'] = [];
  for (const { n, r } of sa.rows) {
    const month = monthStart(sa.col.get(r, 'Month'));
    const name = text(sa.col.get(r, 'Staff'));
    const paid = num(sa.col.get(r, 'Paid Amount'));
    if (!month || !name || paid === null || paid < 0) {
      error(TABS.salaries, n, 'Needs a Month (like 10-2026), a staff name and a paid amount.');
      continue;
    }
    if (!staffNames.has(name.toLowerCase())) warn(TABS.salaries, n, `"${name}" is not in the Staff tab.`);
    salaries.push({ month, staff: name, paid_amount: paid, paid_on: isoDate(sa.col.get(r, 'Paid On')),
                    mode: pay(TABS.salaries, n, sa.col.get(r, 'Payment')), notes: text(sa.col.get(r, 'Notes')) || null });
    totals.salaries = money(totals.salaries + paid);
  }

  // ---- Daily sales (optional)
  const ds = table(TABS.sales, ['Date'], ['Date']);
  const daily: WorkbookPayload['daily_sales'] = [];
  for (const { n, r } of ds.rows) {
    const date = isoDate(ds.col.get(r, 'Date'));
    if (!date) continue; // e.g. a note row
    const parts = ['Dine-in', 'Takeaway', 'Swiggy', 'Zomato', 'Other / Not Split', 'Other'].map(h => num(ds.col.get(r, h)) ?? 0);
    const net = num(ds.col.get(r, 'Net Sales')) ?? parts.reduce((a, b) => a + b, 0);
    if (net <= 0) {
      warn(TABS.sales, n, 'No sales amount; row skipped.');
      continue;
    }
    daily.push({ date, net_sales: money(net), bills: Math.round(num(ds.col.get(r, 'Bills')) ?? 0) });
    totals.sales = money(totals.sales + net);
  }

  const period = mostCommon(purchaseMonths) ?? mostCommon(expenseMonths);
  if (!period) {
    error('File', null, 'No purchases or expenses found, so the month could not be worked out.');
  }

  const hasErrors = issues.some(i => i.level === 'error');
  return {
    payload: hasErrors || !period ? null : {
      file_name: fileName, period, ingredients, suppliers, staff, bills: [...bills.values()],
      payments, expenses, salaries, daily_sales: daily
    },
    issues,
    totals
  };
}

function fmt(n: number): string {
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
}
