import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type {
  AccountingConnectionConfig,
  AccountingExportWorkspace,
  AccountMapping,
  AccountMappingInput,
  ConnectionTestResult,
  ExportRun,
  ExportScopeKey,
} from '../types/accounting-export.types';
import { toMappingSnapshot } from './accounting-export.blob';

const CONFIG_KEY = 'fr48-accounting-config-v1';
const MAPPINGS_KEY = 'fr48-accounting-mappings-v1';
const RUNS_KEY = 'fr48-accounting-runs-v1';

const SCOPE_WEIGHT: Record<ExportScopeKey, number> = {
  invoices: 54,
  payments: 41,
  supplierBills: 27,
  costJournals: 20,
};

function seedConfig(): AccountingConnectionConfig {
  return {
    system: 'QUICKBOOKS',
    mode: 'FILE_EXPORT',
    scopes: ['invoices', 'payments', 'supplierBills', 'costJournals'],
    periodStart: '2026-11-01',
    periodEnd: '2026-11-30',
    schedule: 'DAILY_2300',
    updatedAt: '2026-11-12T17:30:00.000Z',
    updatedBy: 'Nimali Perera',
  };
}

function seedMappings(): AccountMapping[] {
  const ts = '2026-11-01T08:00:00.000Z';
  return [
    {
      id: 'map-1',
      systemItem: 'Timber sales',
      accountCode: '4010',
      accountName: 'Sales – Timber',
      active: true,
      updatedAt: ts,
    },
    {
      id: 'map-2',
      systemItem: 'VAT output',
      accountCode: '2200',
      accountName: 'VAT payable',
      active: true,
      updatedAt: ts,
    },
    {
      id: 'map-3',
      systemItem: 'Felling cost',
      accountCode: '5010',
      accountName: 'Cost – Felling',
      active: true,
      updatedAt: ts,
    },
    {
      id: 'map-4',
      systemItem: 'Transport cost',
      accountCode: '5020',
      accountName: 'Cost – Transport',
      active: true,
      updatedAt: ts,
    },
  ];
}

function seedRuns(): ExportRun[] {
  const snapshot = toMappingSnapshot(seedMappings());
  return [
    {
      id: 'run-3',
      reference: 'ACC-003',
      ranAt: '2026-11-12T23:00:00.000Z',
      system: 'QUICKBOOKS',
      mode: 'FILE_EXPORT',
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
      scopes: ['invoices', 'payments', 'supplierBills', 'costJournals'],
      recordCount: 142,
      status: 'SUCCESS',
      approvalStatus: 'PENDING',
      triggeredBy: 'Scheduled job',
      overlapFlag: true,
      overlapRefs: ['ACC-002'],
      overlapReason: 'Included late November cost journals after initial batch.',
      fileName: 'timbertrack-ACC-003-2026-11.csv',
      mappingSnapshot: snapshot,
    },
    {
      id: 'run-2',
      reference: 'ACC-002',
      ranAt: '2026-11-11T23:00:00.000Z',
      system: 'QUICKBOOKS',
      mode: 'FILE_EXPORT',
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
      scopes: ['invoices', 'payments', 'supplierBills'],
      recordCount: 118,
      status: 'SUCCESS',
      approvalStatus: 'APPROVED',
      triggeredBy: 'Scheduled job',
      approvedBy: 'Rohan Silva',
      approvedAt: '2026-11-12T08:45:00.000Z',
      approvalNote: 'Reconciled with trial balance.',
      fileName: 'timbertrack-ACC-002-2026-11.csv',
      mappingSnapshot: snapshot,
    },
    {
      id: 'run-1',
      reference: 'ACC-001',
      ranAt: '2026-11-10T23:00:00.000Z',
      system: 'XERO',
      mode: 'API_SYNC',
      periodStart: '2026-11-01',
      periodEnd: '2026-11-30',
      scopes: ['invoices', 'payments', 'supplierBills', 'costJournals'],
      recordCount: null,
      status: 'FAILED',
      approvalStatus: 'PENDING',
      triggeredBy: 'Scheduled job',
      errorMessage:
        'Accounting gateway timed out while posting cost journals (HTTP 504). Retry after checking connection.',
    },
  ];
}

function nextRef(runs: ExportRun[]): string {
  const max = runs.reduce((acc, run) => Math.max(acc, Number(run.reference.replace(/\D/g, '')) || 0), 0);
  return `ACC-${String(max + 1).padStart(3, '0')}`;
}

function detectOverlapRefs(
  runs: ExportRun[],
  periodStart: string,
  periodEnd: string,
  scopes: ExportScopeKey[],
): string[] {
  if (!periodStart || !periodEnd || scopes.length === 0) return [];
  const scopeSet = new Set(scopes);
  return runs
    .filter(
      (r) =>
        r.status === 'SUCCESS' &&
        Boolean(r.periodStart && r.periodEnd) &&
        r.periodStart <= periodEnd &&
        r.periodEnd >= periodStart &&
        r.scopes.some((s) => scopeSet.has(s)),
    )
    .map((r) => r.reference);
}

export async function mockGetWorkspace(): Promise<AccountingExportWorkspace> {
  await mockDelay(180);
  return {
    config: readMock(CONFIG_KEY, seedConfig),
    mappings: readMock(MAPPINGS_KEY, seedMappings),
    runs: readMock(RUNS_KEY, seedRuns),
  };
}

export async function mockSaveConfig(
  config: AccountingConnectionConfig,
  actorName: string,
): Promise<AccountingConnectionConfig> {
  await mockDelay(240);
  const next: AccountingConnectionConfig = { ...config, updatedAt: new Date().toISOString(), updatedBy: actorName };
  writeMock(CONFIG_KEY, next);
  return next;
}

export async function mockTestConnection(config: AccountingConnectionConfig): Promise<ConnectionTestResult> {
  await mockDelay(320);
  return {
    ok: config.scopes.length > 0,
    checkedAt: new Date().toISOString(),
    latencyMs: config.mode === 'API_SYNC' ? 184 : 24,
    system: config.system,
    mode: config.mode,
    messageKey: config.mode === 'API_SYNC' ? 'accountingExport.testResult.apiOk' : 'accountingExport.testResult.fileOk',
  };
}

export async function mockRunExport(
  config: AccountingConnectionConfig,
  actorName: string,
  actorId?: string,
  idempotencyKey?: string,
  overlapReason?: string,
): Promise<ExportRun> {
  await mockDelay(360);
  const snapshot = toMappingSnapshot(readMock(MAPPINGS_KEY, seedMappings));
  if (snapshot.length === 0) throw new MockApiError('NO_ACTIVE_MAPPINGS', 400);

  const runs = readMock(RUNS_KEY, seedRuns);
  if (idempotencyKey) {
    const existing = runs.find((r) => r.idempotencyKey === idempotencyKey);
    if (existing) return existing;
  }

  const reference = nextRef(runs);
  const recordCount = config.scopes.reduce((sum, scope) => sum + SCOPE_WEIGHT[scope], 0);
  const monthTag = config.periodStart.slice(0, 7) || 'batch';
  const ext = config.mode === 'API_SYNC' ? 'json' : 'csv';
  const overlapRefs = detectOverlapRefs(runs, config.periodStart, config.periodEnd, config.scopes);
  const hasOverlap = overlapRefs.length > 0;
  const cleanedReason = overlapReason?.trim().slice(0, 200) || undefined;

  const run: ExportRun = {
    id: `run-${Date.now()}`,
    reference,
    ranAt: new Date().toISOString(),
    system: config.system,
    mode: config.mode,
    periodStart: config.periodStart,
    periodEnd: config.periodEnd,
    scopes: [...config.scopes],
    recordCount,
    status: 'SUCCESS',
    approvalStatus: 'PENDING',
    triggeredBy: actorName,
    triggeredById: actorId,
    idempotencyKey,
    ...(hasOverlap ? { overlapFlag: true, overlapRefs, overlapReason: cleanedReason } : {}),
    fileName: `timbertrack-${reference}-${monthTag}.${ext}`,
    mappingSnapshot: snapshot,
  };

  writeMock(RUNS_KEY, [run, ...runs]);
  return run;
}

export async function mockRetryRun(
  runId: string,
  actorName: string,
  actorId?: string,
  idempotencyKey?: string,
): Promise<ExportRun> {
  await mockDelay(320);
  const snapshot = toMappingSnapshot(readMock(MAPPINGS_KEY, seedMappings));
  if (snapshot.length === 0) throw new MockApiError('NO_ACTIVE_MAPPINGS', 400);

  const runs = readMock(RUNS_KEY, seedRuns);
  if (idempotencyKey) {
    const existing = runs.find((r) => r.idempotencyKey === idempotencyKey);
    if (existing) return existing;
  }

  const target = runs.find((r) => r.id === runId);
  if (!target) throw new MockApiError('RUN_NOT_FOUND', 404);
  if (target.status !== 'FAILED') throw new MockApiError('RUN_NOT_FAILED', 409);

  const reference = nextRef(runs);
  const recordCount = target.scopes.reduce((sum, scope) => sum + SCOPE_WEIGHT[scope], 0);
  const monthTag = target.periodStart.slice(0, 7) || 'batch';
  const ext = target.mode === 'API_SYNC' ? 'json' : 'csv';
  const overlapRefs = detectOverlapRefs(runs, target.periodStart, target.periodEnd, target.scopes);

  const retryRun: ExportRun = {
    id: `run-${Date.now()}`,
    reference,
    ranAt: new Date().toISOString(),
    system: target.system,
    mode: target.mode,
    periodStart: target.periodStart,
    periodEnd: target.periodEnd,
    scopes: [...target.scopes],
    recordCount,
    status: 'SUCCESS',
    approvalStatus: 'PENDING',
    triggeredBy: actorName,
    triggeredById: actorId,
    idempotencyKey,
    ...(overlapRefs.length > 0 ? { overlapFlag: true, overlapRefs } : {}),
    fileName: `timbertrack-${reference}-${monthTag}.${ext}`,
    mappingSnapshot: snapshot,
  };

  writeMock(RUNS_KEY, [retryRun, ...runs]);
  return retryRun;
}

export async function mockApproveRun(
  runId: string,
  note: string,
  actorName: string,
  actorId?: string,
): Promise<ExportRun> {
  await mockDelay(240);
  const runs = readMock(RUNS_KEY, seedRuns);
  let updated: ExportRun | undefined;
  const next = runs.map((run) => {
    if (run.id !== runId) return run;
    if (run.status !== 'SUCCESS' || run.approvalStatus !== 'PENDING') {
      throw new MockApiError('RUN_NOT_APPROVABLE', 409);
    }
    if (run.overlapFlag && actorId && run.triggeredById && run.triggeredById === actorId) {
      throw new MockApiError('SELF_APPROVAL_FORBIDDEN', 403);
    }
    updated = {
      ...run,
      approvalStatus: 'APPROVED',
      approvedBy: actorName,
      approvedById: actorId,
      approvedAt: new Date().toISOString(),
      approvalNote: note.trim() || undefined,
    };
    return updated;
  });
  if (!updated) throw new MockApiError('RUN_NOT_FOUND', 404);
  writeMock(RUNS_KEY, next);
  return updated;
}

export async function mockCreateMapping(input: AccountMappingInput): Promise<AccountMapping> {
  await mockDelay(220);
  const mappings = readMock(MAPPINGS_KEY, seedMappings);
  const created: AccountMapping = {
    id: `map-${Date.now()}`,
    systemItem: input.systemItem.trim(),
    accountCode: input.accountCode.trim(),
    accountName: input.accountName.trim(),
    active: true,
    updatedAt: new Date().toISOString(),
  };
  writeMock(MAPPINGS_KEY, [...mappings, created]);
  return created;
}

export async function mockUpdateMapping(id: string, input: AccountMappingInput): Promise<AccountMapping> {
  await mockDelay(220);
  const mappings = readMock(MAPPINGS_KEY, seedMappings);
  let updated: AccountMapping | undefined;
  const next = mappings.map((m) => {
    if (m.id !== id) return m;
    if (!m.active) throw new MockApiError('MAPPING_INACTIVE_LOCKED', 409);
    updated = {
      ...m,
      systemItem: input.systemItem.trim(),
      accountCode: input.accountCode.trim(),
      accountName: input.accountName.trim(),
      updatedAt: new Date().toISOString(),
    };
    return updated;
  });
  if (!updated) throw new MockApiError('MAPPING_NOT_FOUND', 404);
  writeMock(MAPPINGS_KEY, next);
  return updated;
}

export async function mockToggleMappingStatus(id: string, reason: string): Promise<AccountMapping> {
  await mockDelay(220);
  const mappings = readMock(MAPPINGS_KEY, seedMappings);
  let updated: AccountMapping | undefined;
  const next = mappings.map((m) => {
    if (m.id !== id) return m;
    updated = {
      ...m,
      active: !m.active,
      updatedAt: new Date().toISOString(),
      adjustmentReason: reason.trim() || undefined,
    };
    return updated;
  });
  if (!updated) throw new MockApiError('MAPPING_NOT_FOUND', 404);
  writeMock(MAPPINGS_KEY, next);
  return updated;
}
