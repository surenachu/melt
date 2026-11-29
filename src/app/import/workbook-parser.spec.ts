import { lineTotal, parseWorkbook } from './workbook-parser';
import { SheetRows } from './excel-cells';

const OCT_1 = 46296; // Excel date serial for 1 Oct 2026

function workbook(extra: Partial<SheetRows> = {}): SheetRows {
  return {
    Purchases: [
      ['Date', 'Supplier', 'Bill No', 'Item (as on bill)', 'Ingredient', 'Category', 'Qty', 'Unit', 'Rate (₹, before GST)',
       'GST %', 'Amount before GST', 'GST Amount', 'Line Total (₹)', 'Payment', 'Notes'],
      [OCT_1, 'Test Meat Supplier', '9889', 'B/L', 'Chicken boneless', 'Meat', 30, 'kg', 315, 0, 0, 0, 0, 'Credit', null],
      [OCT_1, 'Test Meat Supplier', '9889', 'W', 'Chicken wings', 'Meat', 16, 'kg', 201, 0, 0, 0, 0, 'Credit', null],
      [OCT_1, 'Test Bakery', '257', 'Mini buns', 'Mini bun', 'Bread', 80, 'pcs', 12, 0, 0, 0, 0, '', null],
      // empty formula row and an example row: both skipped
      [null, null, null, null, null, '', '', '', null, null, '', '', '', null, null],
      [OCT_1, 'Test Meat Supplier', 'X', 'x', 'Chicken boneless', '', 1, 'kg', 1, 0, 0, 0, 0, 'Cash', 'EXAMPLE - delete this row']
    ],
    'Bill Totals': [
      ['Date', 'Supplier', 'Bill No', 'Total on Paper Bill (₹)', 'Total of Item Lines (₹)', 'Difference (₹)', 'Check', 'Notes'],
      [OCT_1, 'Test Meat Supplier', '9889', 12666, 0, 0, 'OK', null],
      [OCT_1, 'Test Bakery', '257', 4160, 0, 0, 'CHECK', null]
    ],
    Expenses: [
      ['Paid On', 'For Month', 'Category', 'Description', 'Amount (₹)', 'Payment', 'Paid To', 'Notes'],
      [OCT_1, '10-2026', 'Staff food', 'Staff food', 2400, 'Cash', null, null],
      [null, '09-2026', 'Electricity', 'TNPDCL', 200278, null, null, null]
    ],
    Salaries: [
      ['Month', 'Staff', 'Team', 'Monthly Salary (₹)', 'Paid Amount (₹)', 'Paid On', 'Payment', 'Notes'],
      ['10-2026', 'Staff A', 'KNK', 18000, 18000, null, 'Not stated', null]
    ],
    Ingredients: [
      ['Ingredient', 'Category', 'Base Unit', 'Buying Pack', 'Pack Size', 'Pack Size Unit', 'Must Count', 'Notes'],
      ['Chicken boneless', 'Meat', 'kg', 'kg', 1, 'kg', 'Yes', null],
      ['Chicken wings', 'Meat', 'kg', 'kg', 1, 'kg', 'Yes', null],
      ['Mini bun', 'Bread', 'pcs', 'pcs', 1, 'pcs', 'Yes', null]
    ],
    Suppliers: [['Supplier'], ['Test Meat Supplier'], ['Test Bakery']],
    Staff: [['Name', 'Team', 'Role', 'Monthly Salary (₹)', 'Active'], ['Staff A', 'KNK', null, 18000, 'Yes']],
    ...extra
  };
}

describe('parseWorkbook', () => {
  it('groups purchase lines into bills and works out totals from Qty x Rate', () => {
    const r = parseWorkbook(workbook(), 'oct.xlsx');
    expect(r.payload).not.toBeNull();
    expect(r.payload!.period).toBe('2026-10-01');
    expect(r.payload!.bills.length).toBe(2);
    const chicken = r.payload!.bills.find(b => b.bill_no === '9889')!;
    expect(chicken.lines.length).toBe(2);
    expect(chicken.lines_total).toBe(12666);
    expect(chicken.total_on_bill).toBe(12666);
    expect(r.totals.purchases).toBe(12666 + 960);
    expect(r.totals.lines).toBe(3); // the example row is skipped
  });

  it('flags a paper bill that does not match its items', () => {
    const r = parseWorkbook(workbook(), 'oct.xlsx');
    const warning = r.issues.find(i => i.tab === 'Bill Totals');
    expect(warning?.message).toContain('Bill 257');
    expect(warning?.level).toBe('warning');
  });

  it('reads expenses with the month they belong to', () => {
    const r = parseWorkbook(workbook(), 'oct.xlsx');
    expect(r.payload!.expenses.map(e => e.for_month)).toEqual(['2026-10-01', '2026-09-01']);
    expect(r.payload!.expenses[1].paid_on).toBeNull();
    expect(r.payload!.expenses[1].mode).toBe('Not stated');
    expect(r.totals.expenses).toBe(202678);
  });

  it('blocks the import when a row is missing required data', () => {
    const wb = workbook();
    wb['Purchases'].push([OCT_1, 'Test Meat Supplier', '9890', 'B/L', 'Chicken boneless', '', 0, 'kg', 300, 0]);
    const r = parseWorkbook(wb, 'bad.xlsx');
    expect(r.payload).toBeNull();
    expect(r.issues.some(i => i.level === 'error' && i.row === 7)).toBeTrue();
  });

  it('rejects an expense category the database does not allow', () => {
    const wb = workbook();
    wb['Expenses'].push([OCT_1, '10-2026', 'Party', 'x', 100]);
    expect(parseWorkbook(wb, 'x.xlsx').payload).toBeNull();
  });

  it('refuses a file that is not the workbook', () => {
    const r = parseWorkbook({ Sheet1: [['Order No.']] }, 'orders.xlsx');
    expect(r.payload).toBeNull();
    expect(r.issues[0].message).toContain('not the monthly workbook');
  });

  it('rounds like the database: GST rounded to paise, then the line', () => {
    expect(lineTotal(15, 324.544, 0.05)).toBe(5111.57);
    expect(lineTotal(48, 192, 0.05)).toBe(9676.8);
  });
});
