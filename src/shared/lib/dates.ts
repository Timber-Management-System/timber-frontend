/**
 * Calendar-date helpers in the company time zone (NEXT_PUBLIC_TIMEZONE, default Asia/Colombo).
 * Licence and permit expiry is a calendar date, so "days remaining" must be counted in Colombo
 * days, not 24-hour blocks in the viewer's browser time zone.
 */
export const COMPANY_TIME_ZONE = process.env.NEXT_PUBLIC_TIMEZONE || 'Asia/Colombo';

/** "YYYY-MM-DD" for an instant, as seen in the company time zone. */
export function toCompanyDate(instant: Date | string, timeZone = COMPANY_TIME_ZONE): string {
  const date = typeof instant === 'string' ? new Date(instant) : instant;
  return date.toLocaleDateString('en-CA', { timeZone });
}

/** Today's date in the company time zone. */
export function companyToday(now: Date = new Date(), timeZone = COMPANY_TIME_ZONE): string {
  return toCompanyDate(now, timeZone);
}

const DAY_MS = 86_400_000;

function dayNumber(isoDate: string): number {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

/** Whole calendar days from `from` to `to` (both "YYYY-MM-DD"). Negative when `to` is earlier. */
export function diffDays(from: string, to: string): number {
  return Math.round(dayNumber(to) - dayNumber(from));
}

/** "YYYY-MM-DD" plus a number of days (DST-free, pure calendar arithmetic). */
export function addDays(isoDate: string, days: number): string {
  return new Date((dayNumber(isoDate) + days) * DAY_MS).toISOString().slice(0, 10);
}
