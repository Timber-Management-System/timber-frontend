/**
 * FR-51 felling, production & yield report API. Components call these functions, never fetch.
 *
 * Backend (REPORTS read):
 *   GET /reports/felling-production?from&to -> { from, to, felling, runs, settings }
 *     from and to are yyyy-MM-dd (default: the last two years, so the page can switch periods).
 *     felling: trees felled (FR-16, not voided) by day, site, permit and species, with their logs
 *       (FR-17) and m³.
 *     runs: one per processing order (FR-25) with saved output (FR-26): logs and m³ issued, m³
 *       produced, wastage by kind and the by-product sold or reused.
 *     settings: the volume method and bark basis in force (FR-57, BR-13, BR-15) and the yield
 *       target and low limit (production settings, default 50 and 42).
 *   GET /reports/felling-production?format=csv|pdf&from&to -> the file. A bad date or format is
 *     400 VALIDATION_FAILED.
 *
 * The mock seeds its own records and downloads a CSV for both formats.
 */
import type { VolumeMethod } from '@/business-rules/br-13-volume-method';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay } from '@/shared/lib/mock-store';

import { checkRun, type FellingRecord, type ProductionRun } from '../utils/report';

const ENDPOINT = '/reports/felling-production';

export interface ReportSettings {
  method: VolumeMethod;
  yieldTargetPct: number;
  yieldLowPct: number;
}

export interface FellingProductionData {
  felling: FellingRecord[];
  runs: ProductionRun[];
  settings: ReportSettings;
}

const SITES = [
  { site: 'Ratnapura South Lot A', permitRef: 'FP-2026-001', species: 'Teak', m3PerTree: 1.6 },
  { site: 'Kalutara Ridge Block 2', permitRef: 'FP-2026-002', species: 'Mahogany', m3PerTree: 1.3 },
  { site: 'Kegalle Block B', permitRef: 'FP-2026-003', species: 'Hora', m3PerTree: 1.9 },
];
const MACHINES = ['Band Saw 1', 'Band Saw 2', 'Circular Saw'];
/** Typical yield by species and machine, so the report has a realistic spread. */
const YIELD: Record<string, number> = { Teak: 0.56, Mahogany: 0.52, Hora: 0.47 };
const MACHINE_FACTOR = [1, 0.97, 0.84];

function seed(): FellingProductionData {
  const today = companyToday();
  const felling: FellingRecord[] = [];
  const runs: ProductionRun[] = [];
  for (let i = 0; i < 18; i++) {
    const s = SITES[i % SITES.length];
    const trees = 3 + (i % 4);
    felling.push({
      date: addDays(today, -(4 + i * 6)),
      site: s.site,
      permitRef: s.permitRef,
      species: s.species,
      trees,
      logs: trees * 3 + (i % 2),
      volumeM3: Math.round(trees * s.m3PerTree * (0.9 + (i % 3) * 0.08) * 100) / 100,
      basis: 'OVER_BARK',
      method: 'SMALIAN',
    });
  }
  for (let i = 0; i < 16; i++) {
    const s = SITES[i % SITES.length];
    const m = i % MACHINES.length;
    const inputM3 = Math.round((2.2 + (i % 5) * 0.45) * 100) / 100;
    const outputM3 = Math.round(inputM3 * YIELD[s.species] * MACHINE_FACTOR[m] * 100) / 100;
    const waste = inputM3 - outputM3;
    runs.push({
      orderId: `PO-${String(40 + i).padStart(4, '0')}`,
      date: addDays(today, -(2 + i * 7)),
      machine: MACHINES[m],
      species: s.species,
      logs: 4 + (i % 3),
      inputM3,
      inputBasis: 'UNDER_BARK',
      outputM3,
      outputBasis: 'UNDER_BARK',
      method: 'SMALIAN',
      wastage: {
        SAWDUST: Math.round(waste * 0.3 * 1000) / 1000,
        SLABS: Math.round(waste * 0.42 * 1000) / 1000,
        TRIMMINGS: Math.round(waste * 0.13 * 1000) / 1000,
        DEFECTS: Math.round(waste * 0.15 * 1000) / 1000,
      },
      byProductM3: Math.round(waste * 0.5 * 100) / 100,
    });
  }
  // Two entries with data problems, so supervisors can see how the report handles them.
  runs[1] = { ...runs[1], inputBasis: 'OVER_BARK' }; // BR-15: mixed bark basis
  runs[4] = { ...runs[4], outputM3: Math.round((runs[4].inputM3 + 0.3) * 100) / 100 }; // BR-14: output > input
  return { felling, runs, settings: { method: 'SMALIAN', yieldTargetPct: 50, yieldLowPct: 42 } };
}

export async function loadFellingProduction(): Promise<FellingProductionData> {
  if (!USE_MOCK_API) return api.get<FellingProductionData>(ENDPOINT);
  await mockDelay();
  return seed();
}

export type FellingReportFormat = 'csv' | 'pdf';

export interface FellingReportFile {
  blob: Blob;
  fileName: string;
}

/** The report for from..to (yyyy-MM-dd) as a file. */
export async function downloadFellingProduction(
  format: FellingReportFormat,
  from: string,
  to: string,
): Promise<FellingReportFile> {
  const today = companyToday();
  if (!USE_MOCK_API) {
    const blob = await api.download(ENDPOINT, { format, from, to });
    return { blob, fileName: `felling-production-${today}.${format}` };
  }
  const data = await loadFellingProduction();
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = data.runs
    .filter((r) => r.date >= from && r.date <= to)
    .map(checkRun)
    .map((c) =>
      [c.run.orderId, c.run.date, c.run.machine, c.run.species, c.run.inputM3, c.run.outputM3, c.yieldPct]
        .map(cell)
        .join(','),
    );
  const head = 'Order,Date,Machine,Species,Input m³,Output m³,Yield %';
  const csv = '\uFEFF' + [head, ...rows].join('\r\n') + '\r\n';
  return { blob: new Blob([csv], { type: 'text/csv' }), fileName: `felling-production-${today}.csv` };
}
