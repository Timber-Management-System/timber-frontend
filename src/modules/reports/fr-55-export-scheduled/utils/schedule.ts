/**
 * FR-55 scheduled exports: when a schedule runs next, who receives it, and CSV building
 * (pure, no React). Dates are company dates ("YYYY-MM-DD") and times are "HH:mm" in company time.
 */
export type Frequency = 'DAILY' | 'WEEKLY' | 'MONTHLY';
export const FREQUENCIES: Frequency[] = ['DAILY', 'WEEKLY', 'MONTHLY'];
export type ExportFormat = 'CSV' | 'XLSX' | 'PDF';
export const FORMATS: ExportFormat[] = ['PDF', 'XLSX', 'CSV'];
/** Which period a scheduled report covers when it runs. */
export type Coverage = 'PREVIOUS_DAY' | 'PREVIOUS_WEEK' | 'PREVIOUS_MONTH' | 'SNAPSHOT';
export const COVERAGES: Coverage[] = ['PREVIOUS_DAY', 'PREVIOUS_WEEK', 'PREVIOUS_MONTH', 'SNAPSHOT'];

export interface ScheduleTiming {
  frequency: Frequency;
  /** WEEKLY: 1 = Monday … 7 = Sunday. MONTHLY: day of the month, 1–28 (so every month has it). */
  day: number;
  /** "HH:mm". */
  time: string;
}

function shift(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** ISO weekday of a date: 1 = Monday … 7 = Sunday. */
export function weekday(iso: string): number {
  return ((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
}

/** The next run on or after now, as { date, time }. A run at exactly "now" counts as next. */
export function nextRun(s: ScheduleTiming, today: string, nowTime: string): { date: string; time: string } {
  const notYet = s.time >= nowTime;
  if (s.frequency === 'DAILY') return { date: notYet ? today : shift(today, 1), time: s.time };
  if (s.frequency === 'WEEKLY') {
    let ahead = (s.day - weekday(today) + 7) % 7;
    if (ahead === 0 && !notYet) ahead = 7;
    return { date: shift(today, ahead), time: s.time };
  }
  const [y, m, d] = today.split('-').map(Number);
  const day = Math.min(Math.max(1, s.day), 28);
  const thisMonth = d < day || (d === day && notYet);
  const target = thisMonth ? new Date(Date.UTC(y, m - 1, day)) : new Date(Date.UTC(y, m, day));
  return { date: target.toISOString().slice(0, 10), time: s.time };
}

const EMAIL = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/;

/** Splits "a@x.lk, b@y.lk; c@z.lk" into addresses; returns the invalid ones too. */
export function parseRecipients(text: string): { valid: string[]; invalid: string[] } {
  const parts = text
    .split(/[,;\s]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const unique = [...new Set(parts.map((p) => p.toLowerCase()))];
  return { valid: unique.filter((p) => EMAIL.test(p)), invalid: unique.filter((p) => !EMAIL.test(p)) };
}

export const MAX_RECIPIENTS = 10;

export function scheduleProblems(input: ScheduleTiming & { name: string; recipients: string }): string[] {
  const problems: string[] = [];
  if (!input.name.trim()) problems.push('NAME_REQUIRED');
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time)) problems.push('INVALID_TIME');
  if (input.frequency === 'WEEKLY' && !(input.day >= 1 && input.day <= 7)) problems.push('INVALID_DAY');
  if (input.frequency === 'MONTHLY' && !(input.day >= 1 && input.day <= 28)) problems.push('INVALID_DAY');
  const r = parseRecipients(input.recipients);
  if (r.invalid.length) problems.push('INVALID_EMAIL');
  else if (r.valid.length === 0) problems.push('RECIPIENT_REQUIRED');
  else if (r.valid.length > MAX_RECIPIENTS) problems.push('TOO_MANY_RECIPIENTS');
  return problems;
}

/** The dates a run covers. SNAPSHOT = the state on the run date. */
export function coverageRange(coverage: Coverage, runDate: string): { from: string; to: string } {
  if (coverage === 'PREVIOUS_DAY') return { from: shift(runDate, -1), to: shift(runDate, -1) };
  if (coverage === 'PREVIOUS_WEEK') {
    const monday = shift(runDate, -(weekday(runDate) - 1) - 7);
    return { from: monday, to: shift(monday, 6) };
  }
  if (coverage === 'PREVIOUS_MONTH') {
    const [y, m] = runDate.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 10);
    const last = new Date(Date.UTC(y, m - 1, 0)).toISOString().slice(0, 10);
    return { from: first, to: last };
  }
  return { from: runDate, to: runDate };
}

/**
 * CSV for Excel and other spreadsheet apps: comma-separated, quoted where needed, CRLF line ends.
 * Cells starting with = + - @ are prefixed with ' so a spreadsheet never runs them as formulas.
 */
export function toCsv(columns: string[], rows: (string | number)[][]): string {
  const cell = (v: string | number) => {
    let s = String(v ?? '');
    if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
