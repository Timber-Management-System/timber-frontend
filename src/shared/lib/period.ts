/**
 * Reporting periods used by every report (FR-49, FR-51, …): one list, one meaning.
 * Dates are calendar dates "YYYY-MM-DD" in the company time zone.
 */
export type Period = 'MONTH' | 'QUARTER' | 'YEAR' | 'LAST_YEAR';
export const PERIODS: Period[] = ['MONTH', 'QUARTER', 'YEAR', 'LAST_YEAR'];

/** First and last day of a period, seen from `today`. QUARTER = this month and the two before it. */
export function periodRange(period: Period, today: string): { from: string; to: string } {
  const [y, m] = today.split('-').map(Number);
  if (period === 'MONTH') return { from: `${y}-${String(m).padStart(2, '0')}-01`, to: today };
  if (period === 'YEAR') return { from: `${y}-01-01`, to: today };
  if (period === 'LAST_YEAR') return { from: `${y - 1}-01-01`, to: `${y - 1}-12-31` };
  const start = new Date(Date.UTC(y, m - 1 - 2, 1));
  return { from: start.toISOString().slice(0, 10), to: today };
}

/** Items whose `date` (or the field picked by `dateOf`) falls inside the period. */
export function inPeriod<T>(items: T[], period: Period, today: string, dateOf: (item: T) => string): T[] {
  const { from, to } = periodRange(period, today);
  return items.filter((item) => {
    const date = dateOf(item).slice(0, 10);
    return date >= from && date <= to;
  });
}
