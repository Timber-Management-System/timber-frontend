/**
 * FR-51 felling, production & yield report API. Components call these functions, never fetch.
 *
 * The backend should build this from approved felling records (FR-16/FR-06) and saved production
 * outputs (FR-26). Volumes are m³ with their bark basis (BR-15) and volume method (BR-13).
 *
 * TODO: the endpoint is not in docs/api/ yet; the path is a placeholder to confirm with the backend.
 * TODO: yield target and low limit come from master data (S-26.7) once FR-57 exposes them.
 */
import type { VolumeMethod } from '@/business-rules/br-13-volume-method';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay } from '@/shared/lib/mock-store';

import type { FellingRecord, ProductionRun } from '../utils/report';

const ENDPOINT = '/reports/felling-production'; // TODO: confirm with docs/api/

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
