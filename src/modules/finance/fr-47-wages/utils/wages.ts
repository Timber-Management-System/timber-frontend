/**
 * FR-47 wage calculations (pure, node-testable; relative `.ts` imports on purpose).
 *
 *   gross  = days worked × daily rate + overtime hours × overtime rate + allowances
 *   net    = gross − deductions (never below 0)
 *   labour cost per m³ = crew gross for the week ÷ m³ that crew produced (feeds FR-46 costing)
 *
 * Wage records are entered per worker per week, within the entry deadline after the week ends (BR-10).
 */
import { checkEntryDeadline } from '../../../../business-rules/br-10-entry-deadline/index.ts';
import type { RuleResult } from '../../../../business-rules/rule-result.ts';

export type Crew = 'FELLING' | 'TRANSPORT' | 'SAWMILL' | 'YARD';
export const CREWS: Crew[] = ['FELLING', 'TRANSPORT', 'SAWMILL', 'YARD'];
export type WageStatus = 'SUBMITTED' | 'APPROVED';

/** Days after the week ends that wages may still be entered (BR-10, configurable in FR-58). */
export const WAGE_ENTRY_DAYS = 7;

export interface WageAmounts {
  daysWorked: number;
  dailyRate: number;
  otHours: number;
  otRate: number;
  allowances: number;
  deductions: number;
}

const cents = (n: number) => Math.round(n * 100) / 100;

export function grossPay(w: WageAmounts): number {
  return cents(w.daysWorked * w.dailyRate + w.otHours * w.otRate + w.allowances);
}

export function netPay(w: WageAmounts): number {
  return Math.max(0, cents(grossPay(w) - w.deductions));
}

/** Monday of the week that contains `iso` ("YYYY-MM-DD"). */
export function weekStart(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  const shift = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - shift);
  return d.toISOString().slice(0, 10);
}

export function weekEnd(start: string): string {
  const d = new Date(`${start}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 6);
  return d.toISOString().slice(0, 10);
}

/** Problems with the numbers, as i18n keys (empty = fine). */
export function wageProblems(w: WageAmounts): string[] {
  const problems: string[] = [];
  const values = [w.daysWorked, w.dailyRate, w.otHours, w.otRate, w.allowances, w.deductions];
  if (values.some((v) => !Number.isFinite(v) || v < 0)) problems.push('wages.errors.NEGATIVE');
  if (w.daysWorked > 7) problems.push('wages.errors.TOO_MANY_DAYS');
  if (w.otHours > 40) problems.push('wages.errors.TOO_MUCH_OT');
  if (w.deductions > grossPay(w)) problems.push('wages.errors.DEDUCTIONS_TOO_HIGH');
  return problems;
}

/** BR-10 for a week: entered on `entryDate`, the week ended `weekEnd`. A week still running is fine. */
export function checkWageDeadline(weekEndDate: string, entryDate: string): RuleResult {
  const eventDate = entryDate < weekEndDate ? entryDate : weekEndDate;
  return checkEntryDeadline({ eventDate, entryDate, maxDays: WAGE_ENTRY_DAYS });
}

export interface CrewSummary {
  crew: Crew;
  workers: number;
  days: number;
  otHours: number;
  gross: number;
  /** m³ produced / handled by this crew in the week (from production records). */
  outputM3: number;
  costPerM3: number;
}

export function crewSummaries(
  records: (WageAmounts & { crew: Crew; workerId: string })[],
  outputM3: Partial<Record<Crew, number>>,
): CrewSummary[] {
  return CREWS.map((crew) => {
    const rows = records.filter((r) => r.crew === crew);
    const gross = cents(rows.reduce((s, r) => s + grossPay(r), 0));
    const out = outputM3[crew] ?? 0;
    return {
      crew,
      workers: new Set(rows.map((r) => r.workerId)).size,
      days: rows.reduce((s, r) => s + r.daysWorked, 0),
      otHours: rows.reduce((s, r) => s + r.otHours, 0),
      gross,
      outputM3: out,
      costPerM3: out > 0 ? cents(gross / out) : 0,
    };
  });
}
