import type {
  AccountMapping,
  AccountMappingSnapshot,
  ExportDownloadFormat,
  ExportRun,
  ExportScopeKey,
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

function inferLineScope(systemItem: string, scopes: ExportScopeKey[], index: number): ExportScopeKey {
  if (scopes.length === 1) return scopes[0];
  const lower = systemItem.toLowerCase();
  if ((lower.includes('sale') || lower.includes('vat') || lower.includes('tax')) && scopes.includes('invoices')) {
    return 'invoices';
  }
  if (lower.includes('payment') && scopes.includes('payments')) {
    return 'payments';
  }
  if ((lower.includes('bill') || lower.includes('supplier')) && scopes.includes('supplierBills')) {
    return 'supplierBills';
  }
  if (
    (lower.includes('cost') || lower.includes('felling') || lower.includes('transport')) &&
    scopes.includes('costJournals')
  ) {
    return 'costJournals';
  }
  return scopes[index % scopes.length] ?? 'costJournals';
}

/** Builds an accounting-ready CSV or JSON export using the run's immutable mapping snapshot. */
export function buildMockExportBlob(
  run: ExportRun,
  liveMappings: AccountMapping[],
  format?: ExportDownloadFormat,
): { blob: Blob; fileName: string } {
  const snapshot = run.mappingSnapshot ?? toMappingSnapshot(liveMappings);
  const resolvedFormat: ExportDownloadFormat =
    format ?? (run.fileName?.endsWith('.json') || run.mode === 'API_SYNC' ? 'json' : 'csv');
  const fileName = resolveFileName(run, resolvedFormat);
  const postingDate = run.periodEnd || run.ranAt.slice(0, 10);

  if (resolvedFormat === 'json') {
    const payload = {
      reference: run.reference,
      system: run.system,
      mode: run.mode,
      postingDate,
      period: { start: run.periodStart, end: run.periodEnd },
      scopes: run.scopes,
      recordCount: run.recordCount ?? 0,
      exportedAt: run.ranAt,
      overlapFlag: Boolean(run.overlapFlag),
      ...(run.overlapRefs?.length ? { overlapRefs: run.overlapRefs } : {}),
      ...(run.overlapReason ? { overlapReason: run.overlapReason } : {}),
      accountMappings: snapshot,
      lines: snapshot.map((m, idx) => ({
        postingDate,
        scope: inferLineScope(m.systemItem, run.scopes, idx),
        systemItem: m.systemItem,
        accountCode: m.accountCode,
        accountName: m.accountName,
        currency: 'LKR',
        amount: Number(((idx + 1) * 185000).toFixed(2)),
      })),
    };
    return {
      blob: new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }),
      fileName,
    };
  }

  const header = [
    'RunReference',
    'PostingDate',
    'PeriodStart',
    'PeriodEnd',
    'Scope',
    'SystemItem',
    'AccountCode',
    'AccountName',
    'Currency',
    'Amount',
  ];
  const rows: (string | number)[][] = snapshot.map((m, idx) => [
    run.reference,
    postingDate,
    run.periodStart,
    run.periodEnd,
    inferLineScope(m.systemItem, run.scopes, idx),
    m.systemItem,
    m.accountCode,
    m.accountName,
    'LKR',
    (idx + 1) * 185000,
  ]);
  const csv = [header, ...rows].map((cols) => cols.map(escapeCsvCell).join(',')).join('\r\n');
  // Prepend UTF-8 BOM so Windows Excel renders en-dashes and Sinhala/Tamil characters cleanly.
  return { blob: new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }), fileName };
}
