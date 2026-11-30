import { AUDIT_ACTIONS, type AuditAction, type AuditFilters } from '../types/auditLog';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const isAuditAction = (value: string): value is AuditAction =>
  (AUDIT_ACTIONS as readonly string[]).includes(value);

const cleanText = (value: string | null) => value?.trim() || undefined;
const cleanDate = (value: string | null) =>
  value && DATE_PATTERN.test(value) ? value : undefined;

export function parseAuditParams(params: URLSearchParams): { filters: AuditFilters; page: number } {
  const action = params.get('action');
  const page = Number.parseInt(params.get('page') ?? '', 10);

  return {
    filters: {
      q: cleanText(params.get('q')),
      dateFrom: cleanDate(params.get('dateFrom')),
      dateTo: cleanDate(params.get('dateTo')),
      user: cleanText(params.get('user')),
      module: cleanText(params.get('module')),
      action: action && isAuditAction(action) ? action : undefined,
      recordId: cleanText(params.get('recordId')),
    },
    page: Number.isInteger(page) && page > 0 ? page : 1,
  };
}

export function buildAuditParams(filters: AuditFilters, page: number): URLSearchParams {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  if (page > 1) params.set('page', String(page));

  return params;
}