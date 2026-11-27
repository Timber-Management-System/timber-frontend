import type { AuditEntry, AuditFilters, AuditLogPage, AuditSummary } from '../types/auditLog';
import { MOCK_AUDIT_ENTRIES } from './auditLog.mock';

export const DEFAULT_PAGE_SIZE = 10;
const MOCK_DELAY_MS = 300;

// TODO: flip this default once the backend is connected.
const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK_API !== 'false';
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

export interface AuditLogQuery {
  filters: AuditFilters;
  page: number;
  pageSize?: number;
}

function toParams(filters: AuditFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  return params;
}

const includesText = (value: string | null, search?: string) =>
  !search || (value ?? '').toLowerCase().includes(search.trim().toLowerCase());

function matchesFilters(entry: AuditEntry, filters: AuditFilters): boolean {
  const day = entry.createdAt.slice(0, 10); // "yyyy-mm-dd"

  return (
    (!filters.q || [entry.userName, entry.recordId, entry.summary].some((value) => includesText(value, filters.q))) &&
    (!filters.dateFrom || day >= filters.dateFrom) &&
    (!filters.dateTo || day <= filters.dateTo) &&
    includesText(entry.userName, filters.user) &&
    (!filters.module || entry.module.toLowerCase() === filters.module.toLowerCase()) &&
    (!filters.action || entry.action === filters.action) &&
    includesText(entry.recordId, filters.recordId)
  );
}

async function fetchFromMock({ filters, page, pageSize = DEFAULT_PAGE_SIZE }: AuditLogQuery): Promise<AuditLogPage> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));

  const matches = MOCK_AUDIT_ENTRIES.filter((entry) => matchesFilters(entry, filters));
  const start = (page - 1) * pageSize;

  return { items: matches.slice(start, start + pageSize), page, pageSize, totalItems: matches.length };
}

async function summaryFromMock(filters: AuditFilters): Promise<AuditSummary> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));

  const matches = MOCK_AUDIT_ENTRIES.filter((entry) => matchesFilters(entry, filters));

  return {
    events: matches.length,
    users: new Set(matches.map((entry) => entry.userName)).size,
    updates: matches.filter((entry) => entry.action === 'UPDATE').length,
    approvals: matches.filter((entry) => entry.action === 'APPROVE').length,
  };
}

const CSV_COLUMNS = [
  'Timestamp (UTC)',
  'User',
  'Role',
  'IP address',
  'Module',
  'Action',
  'Record type',
  'Record ID',
  'Summary',
  'Reason',
  'Changes',
];

const csvCell = (value: string | null) => {
  const text = (value ?? '').replace(/^[=+\-@]/, "'$&");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

async function exportFromMock(filters: AuditFilters): Promise<Blob> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));

  const rows = MOCK_AUDIT_ENTRIES.filter((entry) => matchesFilters(entry, filters)).map((entry) =>
    [
      entry.createdAt,
      entry.userName,
      entry.userRole,
      entry.ipAddress,
      entry.module,
      entry.action,
      entry.recordType,
      entry.recordId,
      entry.summary,
      entry.reason,
      entry.changes.map((c) => `${c.field}: ${c.oldValue ?? '—'} → ${c.newValue ?? '—'}`).join('; '),
    ]
      .map(csvCell)
      .join(','),
  );

  return new Blob(['\uFEFF', [CSV_COLUMNS.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' });
}

async function fetchFromApi({ filters, page, pageSize = DEFAULT_PAGE_SIZE }: AuditLogQuery): Promise<AuditLogPage> {
  const params = toParams(filters);
  params.set('page', String(page));
  params.set('pageSize', String(pageSize));

  const response = await fetch(`${API_URL}/audit-logs?${params}`, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
    cache: 'no-store', 
  });

  if (!response.ok) throw new Error(`Audit log request failed (${response.status})`);

  return (await response.json()) as AuditLogPage;
}

async function summaryFromApi(filters: AuditFilters): Promise<AuditSummary> {
  // TODO(FR-01): same cookie and CORS note as above.
  const response = await fetch(`${API_URL}/audit-logs/summary?${toParams(filters)}`, {
    headers: { Accept: 'application/json' },
    credentials: 'include',
    cache: 'no-store',
  });

  if (!response.ok) throw new Error(`Audit summary request failed (${response.status})`);

  return (await response.json()) as AuditSummary;
}

async function exportFromApi(filters: AuditFilters): Promise<Blob> {
  // TODO(FR-01): same cookie and CORS note as above.
  const response = await fetch(`${API_URL}/audit-logs/export?${toParams(filters)}`, {
    headers: { Accept: 'text/csv' },
    credentials: 'include',
    cache: 'no-store',
  });

  if (!response.ok) throw new Error(`Audit log export failed (${response.status})`);

  return response.blob();
}

export const fetchAuditLogs = (query: AuditLogQuery): Promise<AuditLogPage> =>
  USE_MOCK ? fetchFromMock(query) : fetchFromApi(query);

export const fetchAuditSummary = (filters: AuditFilters): Promise<AuditSummary> =>
  USE_MOCK ? summaryFromMock(filters) : summaryFromApi(filters);

export const exportAuditLogsCsv = (filters: AuditFilters): Promise<Blob> =>
  USE_MOCK ? exportFromMock(filters) : exportFromApi(filters);