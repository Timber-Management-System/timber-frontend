/**
 * FR-51 felling, production & yield calculations (pure, no React).
 *
 * Yield and wastage always come from BR-14 (they add up to 100 %). A sawmill run only counts
 * towards yield when its input and output are on the same bark basis (BR-15) and the output is
 * not more than the input (BR-14); other runs are listed as "excluded" so someone can fix them,
 * instead of silently distorting the totals.
 */
import { checkSameBarkBasis, type BarkBasis } from '../../../../business-rules/br-15-bark-basis/index.ts';
import { checkYieldWastage, yieldAndWastage } from '../../../../business-rules/br-14-yield-wastage/index.ts';
import type { RuleResult } from '../../../../business-rules/rule-result.ts';
import type { VolumeMethod } from '../../../../business-rules/br-13-volume-method/index.ts';

export type WastageKind = 'SAWDUST' | 'SLABS' | 'TRIMMINGS' | 'DEFECTS';
export const WASTAGE_KINDS: WastageKind[] = ['SAWDUST', 'SLABS', 'TRIMMINGS', 'DEFECTS'];

export interface FellingRecord {
  date: string;
  site: string;
  permitRef: string;
  species: string;
  trees: number;
  logs: number;
  volumeM3: number;
  basis: BarkBasis;
  method: VolumeMethod;
}

export interface ProductionRun {
  orderId: string;
  date: string;
  machine: string;
  species: string;
  logs: number;
  inputM3: number;
  inputBasis: BarkBasis;
  outputM3: number;
  outputBasis: BarkBasis;
  method: VolumeMethod;
  wastage: Record<WastageKind, number>;
  /** Wastage sold or reused (slabs as firewood, sawdust as fuel), m³. */
  byProductM3: number;
}

export interface CheckedRun {
  run: ProductionRun;
  check: RuleResult;
  yieldPct: number;
  wastagePct: number;
}

export function checkRun(run: ProductionRun): CheckedRun {
  const basis = checkSameBarkBasis({ inputBasis: run.inputBasis, outputBasis: run.outputBasis });
  const check = basis.ok ? checkYieldWastage({ inputM3: run.inputM3, outputM3: run.outputM3 }) : basis;
  const yw = yieldAndWastage(run.inputM3, run.outputM3);
  return { run, check, yieldPct: yw.yieldPercent, wastagePct: yw.wastagePercent };
}

export interface YieldGroup {
  key: string;
  runs: number;
  logs: number;
  inputM3: number;
  outputM3: number;
  yieldPct: number;
  wastagePct: number;
  wastageM3: number;
  wastage: Record<WastageKind, number>;
  byProductM3: number;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const zero = (): Record<WastageKind, number> => ({ SAWDUST: 0, SLABS: 0, TRIMMINGS: 0, DEFECTS: 0 });

export function yieldGroup(key: string, runs: ProductionRun[]): YieldGroup {
  const inputM3 = r3(runs.reduce((s, r) => s + r.inputM3, 0));
  const outputM3 = r3(runs.reduce((s, r) => s + r.outputM3, 0));
  const yw = yieldAndWastage(inputM3, outputM3);
  const wastage = zero();
  for (const r of runs) for (const k of WASTAGE_KINDS) wastage[k] = r3(wastage[k] + r.wastage[k]);
  return {
    key,
    runs: runs.length,
    logs: runs.reduce((s, r) => s + r.logs, 0),
    inputM3,
    outputM3,
    yieldPct: yw.yieldPercent,
    wastagePct: yw.wastagePercent,
    wastageM3: yw.wastageM3,
    wastage,
    byProductM3: r3(runs.reduce((s, r) => s + r.byProductM3, 0)),
  };
}

/** Yield by species or machine from valid runs only; lowest yield first. */
export function yieldGroups(runs: ProductionRun[], by: 'species' | 'machine'): YieldGroup[] {
  const map = new Map<string, ProductionRun[]>();
  for (const r of runs) map.set(r[by], [...(map.get(r[by]) ?? []), r]);
  return [...map.entries()].map(([k, list]) => yieldGroup(k, list)).sort((a, b) => a.yieldPct - b.yieldPct);
}

export interface FellingGroup {
  key: string;
  sub: string;
  trees: number;
  logs: number;
  volumeM3: number;
  m3PerTree: number;
}

export function fellingGroups(records: FellingRecord[], by: 'site' | 'species' | 'permitRef'): FellingGroup[] {
  const map = new Map<string, FellingRecord[]>();
  for (const r of records) map.set(r[by], [...(map.get(r[by]) ?? []), r]);
  return [...map.entries()]
    .map(([key, list]) => {
      const trees = list.reduce((s, r) => s + r.trees, 0);
      const volumeM3 = r3(list.reduce((s, r) => s + r.volumeM3, 0));
      const other = by === 'species' ? 'site' : 'species';
      return {
        key,
        sub: [...new Set(list.map((r) => r[other]))].join(', '),
        trees,
        logs: list.reduce((s, r) => s + r.logs, 0),
        volumeM3,
        m3PerTree: trees ? Math.round((volumeM3 / trees) * 100) / 100 : 0,
      };
    })
    .sort((a, b) => b.volumeM3 - a.volumeM3);
}

export type YieldTone = 'ok' | 'warn' | 'crit';
export function yieldTone(pct: number, targetPct: number, lowPct: number): YieldTone {
  if (pct < lowPct) return 'crit';
  if (pct < targetPct) return 'warn';
  return 'ok';
}

export function inRange<T extends { date: string }>(items: T[], from: string, to: string): T[] {
  return items.filter((i) => i.date >= from && i.date <= to);
}
