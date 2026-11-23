import type { AuditEntry, AuditFilters, AuditLogPage } from '../types/auditLog';
import { MOCK_AUDIT_ENTRIES } from './auditLog.mock';

export const DEFAULT_PAGE_SIZE = 10;
const MOCK_DELAY_MS = 300;

export interface AuditLogQuery {
  filters: AuditFilters;
  page: number;
  pageSize?: number;
}

const includesText = (value: string | null, search?: string) =>
  !search || (value ?? '').toLowerCase().includes(search.trim().toLowerCase());

function matchesFilters(entry: AuditEntry, filters: AuditFilters): boolean {
  const day = entry.createdAt.slice(0, 10); 

  return (
    (!filters.dateFrom || day >= filters.dateFrom) &&
    (!filters.dateTo || day <= filters.dateTo) &&
    includesText(entry.userName, filters.user) &&
    (!filters.module || entry.module.toLowerCase() === filters.module.toLowerCase()) &&
    (!filters.action || entry.action === filters.action) &&
    includesText(entry.recordId, filters.recordId)
  );
}

export async function fetchAuditLogs({
  filters,
  page,
  pageSize = DEFAULT_PAGE_SIZE,
}: AuditLogQuery): Promise<AuditLogPage> {
  await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));

  const matches = MOCK_AUDIT_ENTRIES.filter((entry) => matchesFilters(entry, filters));
  const start = (page - 1) * pageSize;

  return {
    items: matches.slice(start, start + pageSize),
    page,
    pageSize,
    totalItems: matches.length,
  };
}