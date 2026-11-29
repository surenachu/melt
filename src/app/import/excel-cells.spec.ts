import { columns, isoDate, monthStart, num } from './excel-cells';

describe('excel cells', () => {
  it('reads Excel date serials and typed dates', () => {
    expect(isoDate(46296)).toBe('2026-10-01'); // Excel serial for 1 Oct 2026
    expect(isoDate('29-10-2026')).toBe('2026-10-29');
    expect(isoDate('29/10/2026')).toBe('2026-10-29');
    expect(isoDate('2026-10-29')).toBe('2026-10-29');
    expect(isoDate('31 Oct 2026')).toBe('2026-10-31');
    expect(isoDate('31-02-2026')).toBeNull(); // no 31 Feb
    expect(isoDate('')).toBeNull();
  });

  it('reads months for "For Month" cells', () => {
    expect(monthStart('10-2026')).toBe('2026-10-01');
    expect(monthStart('9/2026')).toBe('2026-09-01');
    expect(monthStart('Oct 2026')).toBe('2026-10-01');
    expect(monthStart(46296)).toBe('2026-10-01');
    expect(monthStart('13-2026')).toBeNull();
  });

  it('reads numbers with ₹ and commas', () => {
    expect(num('₹ 1,250.50')).toBe(1250.5);
    expect(num(42)).toBe(42);
    expect(num('')).toBeNull();
    expect(num('abc')).toBeNull();
  });

  it('finds columns by header text, ignoring brackets and case', () => {
    const col = columns(['Date', 'Rate (₹, before GST)', 'GST %']);
    const row = ['x', 352, 0.05];
    expect(col.get(row, 'rate')).toBe(352);
    expect(col.get(row, 'GST %')).toBe(0.05);
    expect(col.has('Qty')).toBeFalse();
  });
});
