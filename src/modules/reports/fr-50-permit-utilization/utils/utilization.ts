/**
 * FR-50 permit utilisation calculations (pure, no React).
 *
 * The forecast answers the two questions managers ask about each permit: "will we run out of
 * quota before it expires?" and "how much quota will we lose when it expires unused?". It uses the
 * average felling rate since the permit became valid, which is simple to explain.
 */
import { diffDays } from '../../../../shared/lib/dates.ts';

export interface PermitInput {
  id: string;
  reference: string;
  siteName: string;
  species: string[];
  allocatedM3: number;
  usedM3: number;
  status: 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';
  validFrom: string;
  validUntil: string;
}

export interface FellingInput {
  permitId: string;
  fellingDate: string;
  volumeM3: number;
  status: 'APPROVED' | 'BLOCKED';
}

/**
 * CLOSED: expired or suspended. USED_UP: no quota left. RUNS_OUT_FIRST: at this rate the quota
 * runs out before the permit expires. UNDERUSED: more than UNDERUSED_PERCENT will be left unused.
 */
export type Outlook = 'CLOSED' | 'USED_UP' | 'RUNS_OUT_FIRST' | 'UNDERUSED' | 'ON_TRACK';
export const OUTLOOK_ORDER: Outlook[] = ['RUNS_OUT_FIRST', 'USED_UP', 'UNDERUSED', 'ON_TRACK', 'CLOSED'];
export const UNDERUSED_PERCENT = 20;
export const NEAR_FULL_PERCENT = 80;

export interface UtilisationRow {
  permit: PermitInput;
  usedPct: number;
  remainingM3: number;
  daysLeft: number;
  /** m³ per day since the permit became valid. */
  ratePerDay: number;
  /** m³ expected to be used by the expiry date at this rate (never more than allocated). */
  projectedM3: number;
  projectedUnusedM3: number;
  /** Date the quota runs out at this rate (only for RUNS_OUT_FIRST). */
  runsOutOn?: string;
  /** Days between running out and the expiry date (RUNS_OUT_FIRST only). */
  daysEarly: number;
  lastFelling?: string;
  blockedAttempts: number;
  outlook: Outlook;
}

const round = (n: number, dp = 1) => Math.round(n * 10 ** dp) / 10 ** dp;

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function utilisationRow(permit: PermitInput, entries: FellingInput[], today: string): UtilisationRow {
  const own = entries.filter((e) => e.permitId === permit.id);
  const approved = own.filter((e) => e.status === 'APPROVED');
  const remainingM3 = round(Math.max(0, permit.allocatedM3 - permit.usedM3), 2);
  const usedPct = permit.allocatedM3 > 0 ? round((permit.usedM3 / permit.allocatedM3) * 100) : 0;
  const daysLeft = diffDays(today, permit.validUntil);
  const elapsed = Math.max(1, diffDays(permit.validFrom, today < permit.validUntil ? today : permit.validUntil) + 1);
  const ratePerDay = round(permit.usedM3 / elapsed, 3);
  const projectedM3 = round(Math.min(permit.allocatedM3, permit.usedM3 + ratePerDay * Math.max(0, daysLeft)), 1);
  const projectedUnusedM3 = round(Math.max(0, permit.allocatedM3 - projectedM3), 1);
  const lastFelling = approved
    .map((e) => e.fellingDate)
    .sort()
    .at(-1);

  let outlook: Outlook;
  let runsOutOn: string | undefined;
  if (permit.status !== 'ACTIVE' || daysLeft < 0) outlook = 'CLOSED';
  else if (remainingM3 <= 0) outlook = 'USED_UP';
  else if (ratePerDay > 0 && remainingM3 / ratePerDay < daysLeft) {
    outlook = 'RUNS_OUT_FIRST';
    runsOutOn = addDaysIso(today, Math.ceil(remainingM3 / ratePerDay));
  } else if ((projectedUnusedM3 / permit.allocatedM3) * 100 > UNDERUSED_PERCENT) outlook = 'UNDERUSED';
  else outlook = 'ON_TRACK';

  return {
    permit,
    usedPct,
    remainingM3,
    daysLeft,
    ratePerDay,
    projectedM3,
    projectedUnusedM3: outlook === 'CLOSED' ? remainingM3 : projectedUnusedM3,
    runsOutOn,
    daysEarly: runsOutOn ? diffDays(runsOutOn, permit.validUntil) : 0,
    lastFelling,
    blockedAttempts: own.length - approved.length,
    outlook,
  };
}

/** Rows that need someone to act come first, then by how full the permit is. */
export function utilisationRows(permits: PermitInput[], entries: FellingInput[], today: string): UtilisationRow[] {
  return permits
    .map((p) => utilisationRow(p, entries, today))
    .sort((a, b) => OUTLOOK_ORDER.indexOf(a.outlook) - OUTLOOK_ORDER.indexOf(b.outlook) || b.usedPct - a.usedPct);
}

export function utilisationSummary(rows: UtilisationRow[]) {
  const active = rows.filter((r) => r.outlook !== 'CLOSED');
  const allocated = round(active.reduce((s, r) => s + r.permit.allocatedM3, 0));
  const used = round(active.reduce((s, r) => s + r.permit.usedM3, 0));
  return {
    activePermits: active.length,
    allocated,
    used,
    usedPct: allocated ? round((used / allocated) * 100) : 0,
    nearFull: active.filter((r) => r.usedPct >= NEAR_FULL_PERCENT).length,
    atRiskUnusedM3: round(active.filter((r) => r.outlook === 'UNDERUSED').reduce((s, r) => s + r.projectedUnusedM3, 0)),
    lostM3: round(rows.filter((r) => r.outlook === 'CLOSED').reduce((s, r) => s + r.remainingM3, 0)),
  };
}
