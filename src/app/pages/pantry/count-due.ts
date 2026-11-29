import { LatestCount } from '../../models/stock-count';
import { addDays, daysInclusive } from '../../utils/date';

// The shop counts once a week, at closing time (see CLAUDE.md "Food cost approach").
export const COUNT_EVERY_DAYS = 7;

export interface CountDue {
  lastDate: string | null; // newest count of any active ingredient, 'YYYY-MM-DD'
  daysAgo: number | null; // 0 = counted today
  nextDue: string | null; // lastDate + 7 days
  due: boolean; // never counted, or the next count is today or overdue
}

/** When the shop last counted, and whether the weekly count is due. */
export function countDue(latest: LatestCount[], activeIds: Set<number>, today: string): CountDue {
  const dates = latest.filter(c => activeIds.has(c.raw_material_id)).map(c => c.date);
  if (dates.length === 0) return { lastDate: null, daysAgo: null, nextDue: null, due: true };

  // 'YYYY-MM-DD' strings sort the same way as the dates they hold.
  const lastDate = dates.reduce((a, b) => (a > b ? a : b));
  const nextDue = addDays(lastDate, COUNT_EVERY_DAYS);
  return {
    lastDate,
    daysAgo: daysInclusive(lastDate, today) - 1,
    nextDue,
    due: nextDue <= today
  };
}
