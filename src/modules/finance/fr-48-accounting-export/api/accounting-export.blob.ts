import type {
  AccountMapping,
  AccountMappingSnapshot,
  ExportDownloadFormat,
  ExportRun,
} from '../types/accounting-export.types';

/** Neutralizes CSV formula injection (DDE) on string cells while keeping numeric values numeric. */
function escapeCsvCell(value: string | number): string {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value.toFixed(2) : '0.00';
  }
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toMappingSnapshot(mappings: AccountMapping[]): AccountMappingSnapshot[] {
  return mappings
    .filter((m) => m.active)
    .map((m) => ({
      systemItem: m.systemItem,
      accountCode: m.accountCode,
      accountName: m.accountName,
    }));
}

function resolveFileName(run: ExportRun, format: ExportDownloadFormat): string {
  const stem = (run.fileName ?? `timbertrack-${run.reference}`).replace(/\.(csv|json)$/i, '');
  return `${stem}.${format}`;
}

/** Builds a downloadable sample ledger export in CSV or JSON using the run's immutable mapping snapshot. */
export function buildMockExportBlob(
  run: ExportRun,
  liveMappings: AccountMapping[],
  format?: ExportDownloadFormat,
): { blob: Blob; fileName: string } {
  const snapshot = run.mappingSnapshot ?? toMappingSnapshot(liveMappings);
  const resolvedFormat: ExportDownloadFormat =
    format ?? (run.fileName?.endsWith('.json') || run.mode === 'API_SYNC' ? 'json' : 'csv');
  const fileName = resolveFileName(run, resolvedFormat);

  if (resolvedFormat === 'json') {
    const payload = {
      reference: run.reference,
      system: run.system,
      mode: run.mode,
      period: { start: run.periodStart, end: run.periodEnd },
      scopes: run.scopes,
      recordCount: run.recordCount ?? 0,
      exportedAt: run.ranAt,
      accountMappings: snapshot,
    };
    return {
      blob: new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
      fileName,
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
  const rows: (string | number)[][] = snapshot.map((m, idx) => [
    run.reference,
    run.periodStart,
    run.periodEnd,
    m.systemItem,
    m.accountCode,
    m.accountName,
    'LKR',
    (idx + 1) * 185000,
  ]);
  const csv = [header, ...rows].map((cols) => cols.map(escapeCsvCell).join(',')).join('\r\n');
  return { blob: new Blob([csv], { type: 'text/csv;charset=utf-8' }), fileName };
}
