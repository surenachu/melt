import { addDays, daysInclusive, endOfMonth, startOfMonth, startOfWeek } from './date';

describe('date utils', () => {
  it('adds days across month ends', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
  });

  it('finds the Monday of the week', () => {
    expect(startOfWeek('2026-11-27')).toBe('2026-11-23'); // Friday
    expect(startOfWeek('2026-11-29')).toBe('2026-11-23'); // Sunday
    expect(startOfWeek('2026-11-23')).toBe('2026-11-23'); // Monday
  });

  it('finds month start and end', () => {
    expect(startOfMonth('2026-11-27')).toBe('2026-11-01');
    expect(endOfMonth('2026-11-27')).toBe('2026-11-30');
    expect(endOfMonth('2028-02-10')).toBe('2028-02-29');
  });

  it('counts days inclusively', () => {
    expect(daysInclusive('2026-11-23', '2026-11-29')).toBe(7);
    expect(daysInclusive('2026-11-27', '2026-11-27')).toBe(1);
  });
});
