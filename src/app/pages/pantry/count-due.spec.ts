import { LatestCount } from '../../models/stock-count';
import { countDue } from './count-due';

function count(raw_material_id: number, date: string): LatestCount {
  return { raw_material_id, date, counted_quantity: 1, expected_quantity: 1, difference: 0 };
}

describe('countDue', () => {
  const active = new Set([1, 2]);

  it('is due when nothing was ever counted', () => {
    expect(countDue([], active, '2026-11-29')).toEqual({ lastDate: null, daysAgo: null, nextDue: null, due: true });
  });

  it('uses the newest count and is not due within a week', () => {
    const due = countDue([count(1, '2026-11-20'), count(2, '2026-11-25')], active, '2026-11-29');
    expect(due).toEqual({ lastDate: '2026-11-25', daysAgo: 4, nextDue: '2026-12-02', due: false });
  });

  it('is due exactly 7 days after the last count', () => {
    expect(countDue([count(1, '2026-11-22')], active, '2026-11-29').due).toBeTrue();
  });

  it('ignores inactive ingredients', () => {
    const due = countDue([count(1, '2026-11-15'), count(9, '2026-11-28')], active, '2026-11-29');
    expect(due.lastDate).toBe('2026-11-15');
    expect(due.due).toBeTrue();
  });
});
