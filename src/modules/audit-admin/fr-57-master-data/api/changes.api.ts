/**
 * FR-57 import and changes: /master-data/species-import and /master-data/changes.
 * In mock mode the waiting changes come from the sample tax rates and grade rules.
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay } from '@/shared/lib/mock-store';

import type { HistoryEntry, ImportResult, ImportRow, PendingChange } from '../types/changes.types';

import { LIMIT_FIELDS } from './grade-rules-format';
import { approveGradeRules, getGradeRules, rejectGradeRules } from './grades.api';
import { createSpecies, listSpecies } from './species.api';
import { approveTaxRate, listTaxRates, rejectTaxRate } from './tax-rates.api';

const IMPORT = '/master-data/species-import';
const CHANGES = '/master-data/changes';

async function mockPending(): Promise<PendingChange[]> {
  const [rates, rules] = await Promise.all([listTaxRates(), getGradeRules()]);
  const out: PendingChange[] = rates
    .filter((r) => r.status === 'PENDING')
    .map((r) => {
      const before = rates.find(
        (o) =>
          (o.status === 'ACTIVE' || o.status === 'SCHEDULED') && o.taxType === r.taxType && o.appliesTo === r.appliesTo,
      );
      return {
        kind: 'TAX_RATE',
        id: r.id,
        record: r.code,
        differences: [{ field: 'ratePct', from: before && `${before.ratePct}%`, to: `${r.ratePct}%` }],
        effectiveFrom: r.effectiveFrom,
        requestedBy: r.createdBy,
        mine: r.mine,
      };
    });
  if (rules.pending) {
    const differences = rules.pending.rules.flatMap((next) => {
      const now = rules.current.rules.find((r) => r.grade === next.grade);
      // Raw values, as the backend sends them.
      return LIMIT_FIELDS.filter((f) => now?.[f] !== next[f]).map((f) => ({
        subject: next.grade,
        field: f,
        from: now?.[f]?.toString(),
        to: next[f]?.toString(),
      }));
    });
    out.push({
      kind: 'GRADE_RULES',
      id: rules.pending.id,
      record: [...new Set(differences.map((d) => d.subject))].join(', '),
      differences,
      requestedBy: rules.pending.submittedBy,
      mine: rules.pending.mine,
    });
  }
  return out;
}

export async function listPendingChanges(): Promise<PendingChange[]> {
  if (!USE_MOCK_API) return api.get<PendingChange[]>(`${CHANGES}/pending`);
  return mockPending();
}

export async function listChangeHistory(): Promise<HistoryEntry[]> {
  if (!USE_MOCK_API) return api.get<HistoryEntry[]>(`${CHANGES}/history`);
  await mockDelay();
  return [];
}

export async function approveChange(change: PendingChange): Promise<void> {
  if (change.kind === 'TAX_RATE') await approveTaxRate(change.id);
  else await approveGradeRules(change.id);
}

export async function rejectChange(change: PendingChange, reason: string): Promise<void> {
  if (change.kind === 'TAX_RATE') await rejectTaxRate(change.id, reason);
  else await rejectGradeRules(change.id, reason);
}

/** dryRun only checks the rows. Existing species are never changed. */
export async function importSpecies(rows: ImportRow[], dryRun: boolean): Promise<ImportResult> {
  if (!USE_MOCK_API) return api.post<ImportResult>(IMPORT, { rows, dryRun });
  await mockDelay();
  const existing = await listSpecies();
  const codes = new Set(existing.map((s) => s.code.toUpperCase()));
  const result: ImportResult = { total: rows.length, ready: 0, errors: 0, duplicates: 0, imported: 0, rows: [] };
  const ready: ImportRow[] = [];
  for (const r of rows) {
    const code = r.code.toUpperCase();
    const flag = r.protectedText.toLowerCase();
    const error = !code
      ? 'Code is required'
      : !r.nameEn
        ? 'Common name is required'
        : flag && flag !== 'yes' && flag !== 'no'
          ? 'Protected must be Yes or No'
          : undefined;
    if (error) {
      result.errors++;
      result.rows.push({ row: r.row, status: 'FAILED', message: error });
    } else if (codes.has(code)) {
      result.duplicates++;
      result.rows.push({ row: r.row, status: 'DUPLICATE', message: `Code ${code} is already used` });
    } else {
      codes.add(code);
      ready.push({ ...r, code });
      result.rows.push({ row: r.row, status: 'MATCHED' });
    }
  }
  result.ready = ready.length;
  if (!dryRun) {
    for (const r of ready) {
      await createSpecies({
        code: r.code,
        nameEn: r.nameEn,
        scientificName: r.scientificName,
        nameSi: '',
        nameTa: '',
        tradeGroup: r.tradeGroup,
        airDryDensity: r.density ? Number(r.density) : undefined,
        allowedGrades: ['A', 'B', 'C'],
        protectedSpecies: r.protectedText.toLowerCase() === 'yes',
        specialPermit: false,
      });
      result.imported++;
    }
  }
  return result;
}
