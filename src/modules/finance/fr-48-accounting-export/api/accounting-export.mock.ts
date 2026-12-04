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
      fileName: 'timbertrack-ACC-003-2026-11.csv',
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
  const max = runs.reduce((acc, run) => {
    const n = Number(run.reference.replace(/\D/g, '')) || 0;
    return Math.max(acc, n);
  }, 0);
  return `ACC-${String(max + 1).padStart(3, '0')}`;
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
  const next: AccountingConnectionConfig = {
    ...config,
    updatedAt: new Date().toISOString(),
    updatedBy: actorName,
  };
  writeMock(CONFIG_KEY, next);
  return next;
}

export async function mockTestConnection(config: AccountingConnectionConfig): Promise<ConnectionTestResult> {
  await mockDelay(320);
  const ok = config.scopes.length > 0;
  return {
    ok,
    checkedAt: new Date().toISOString(),
    latencyMs: config.mode === 'API_SYNC' ? 184 : 24,
    system: config.system,
    mode: config.mode,
    messageKey: config.mode === 'API_SYNC' ? 'accountingExport.testResult.apiOk' : 'accountingExport.testResult.fileOk',
  };
}

export async function mockRunExport(config: AccountingConnectionConfig, actorName: string): Promise<ExportRun> {
  await mockDelay(360);
  const runs = readMock(RUNS_KEY, seedRuns);
  const reference = nextRef(runs);
  const recordCount = config.scopes.reduce((sum, scope) => sum + SCOPE_WEIGHT[scope], 0);
  const monthTag = config.periodStart.slice(0, 7) || 'batch';
  const ext = config.mode === 'API_SYNC' ? 'json' : 'csv';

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
    fileName: `timbertrack-${reference}-${monthTag}.${ext}`,
  };

  writeMock(RUNS_KEY, [run, ...runs]);
  return run;
}

export async function mockRetryRun(runId: string, actorName: string): Promise<ExportRun> {
  await mockDelay(320);
  const runs = readMock(RUNS_KEY, seedRuns);
  const target = runs.find((r) => r.id === runId);
  if (!target) throw new MockApiError('RUN_NOT_FOUND', 404);

  const reference = nextRef(runs);
  const recordCount = target.scopes.reduce((sum, scope) => sum + SCOPE_WEIGHT[scope], 0);
  const monthTag = target.periodStart.slice(0, 7) || 'batch';
  const ext = target.mode === 'API_SYNC' ? 'json' : 'csv';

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
    fileName: `timbertrack-${reference}-${monthTag}.${ext}`,
  };

  writeMock(RUNS_KEY, [retryRun, ...runs]);
  return retryRun;
}

export async function mockApproveRun(runId: string, note: string, actorName: string): Promise<ExportRun> {
  await mockDelay(240);
  const runs = readMock(RUNS_KEY, seedRuns);
  let updated: ExportRun | undefined;
  const next = runs.map((run) => {
    if (run.id !== runId) return run;
    updated = {
      ...run,
      approvalStatus: 'APPROVED',
      approvedBy: actorName,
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

function escapeCsvCell(value: string | number): string {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Builds a downloadable sample ledger export using active account mappings. */
export function buildMockExportBlob(run: ExportRun, mappings: AccountMapping[]): { blob: Blob; fileName: string } {
  const activeMappings = mappings.filter((m) => m.active);
  const baseName = run.fileName ?? `timbertrack-${run.reference}.csv`;

  if (baseName.endsWith('.json')) {
    const payload = {
      reference: run.reference,
      system: run.system,
      mode: run.mode,
      period: { start: run.periodStart, end: run.periodEnd },
      scopes: run.scopes,
      recordCount: run.recordCount ?? 0,
      exportedAt: run.ranAt,
      accountMappings: activeMappings.map((m) => ({
        systemItem: m.systemItem,
        accountCode: m.accountCode,
        accountName: m.accountName,
      })),
    };
    return {
      blob: new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
      fileName: baseName,
    };
  }

  const header = [
    'RunReference',
    'PeriodStart',
    'PeriodEnd',
    'SystemItem',
    'AccountCode',
    'AccountName',
    'Currency',
    'Amount',
  ];
  const rows = activeMappings.map((m, idx) => [
    run.reference,
    run.periodStart,
    run.periodEnd,
    m.systemItem,
    m.accountCode,
    m.accountName,
    'LKR',
    ((idx + 1) * 185000).toFixed(2),
  ]);
  const csv = [header, ...rows].map((cols) => cols.map(escapeCsvCell).join(',')).join('\r\n');
  return {
    blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    fileName: baseName,
  };
}
