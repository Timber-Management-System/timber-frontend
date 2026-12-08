import { fail, pass, type RuleResult } from '../rule-result.ts';

/**
 * BR-10: felling and log records must be entered within the agreed number of days (FR-16, FR-17, FR-19).
 *
 * The limit comes from system configuration (FR-58). Dates are "YYYY-MM-DD" in company time.
 * A record dated in the future is refused too.
 */
export const DEFAULT_ENTRY_DEADLINE_DAYS = 3;

const DAY_MS = 86_400_000;
const dayNumber = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d) / DAY_MS;
};

export function daysLate(eventDate: string, entryDate: string): number {
  return Math.round(dayNumber(entryDate) - dayNumber(eventDate));
}

export function checkEntryDeadline({
  eventDate,
  entryDate,
  maxDays = DEFAULT_ENTRY_DEADLINE_DAYS,
}: {
  eventDate: string;
  entryDate: string;
  maxDays?: number;
}): RuleResult {
  const days = daysLate(eventDate, entryDate);
  if (days < 0) return fail('BR-10', 'FUTURE_DATE', 'rules.br10.futureDate', { date: eventDate });
  if (days > maxDays) return fail('BR-10', 'ENTRY_TOO_LATE', 'rules.br10.tooLate', { days, maxDays });
  return pass();
}
