import { hasOrders, hasSpend, pctChange, previousMonth } from './report-utils';
import { MonthReport } from '../../models/month-report';

describe('report utils', () => {
  it('works out the change from Month A to Month B', () => {
    expect(pctChange(100, 120)).toBeCloseTo(0.2);
    expect(pctChange(200, 150)).toBeCloseTo(-0.25);
    expect(pctChange(0, 50)).toBeNull(); // nothing in Month A: not comparable
  });

  it('tells "not imported" apart from a real zero', () => {
    const empty = { coverage: { purchase_lines: 0, expenses: 0, salaries: 0, orders: 0, daily_sales: 0 } } as MonthReport;
    const some = { coverage: { purchase_lines: 3, expenses: 0, salaries: 0, orders: 5, daily_sales: 0 } } as MonthReport;
    expect(hasSpend(empty)).toBeFalse();
    expect(hasOrders(empty)).toBeFalse();
    expect(hasSpend(some)).toBeTrue();
    expect(hasOrders(some)).toBeTrue();
    expect(hasSpend(null)).toBeFalse();
  });

  it('finds the month before', () => {
    expect(previousMonth('2026-10-01')).toBe('2026-09-01');
    expect(previousMonth('2026-01-01')).toBe('2025-12-01');
  });
});
