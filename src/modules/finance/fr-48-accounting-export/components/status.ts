import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { Area } from '@/shared/lib/auth/permissions';

import type {
  AccountingConnectionConfig,
  AccountingSystem,
  ExportApprovalStatus,
  ExportMode,
  ExportRunStatus,
  ExportSchedule,
  ExportScopeKey,
} from '../types/accounting-export.types';

/** Permission area mapped to /finance/accounting-export in permissions.ts */
export const ACCOUNTING_EXPORT_AREA: Area = 'invoices-payments';

export const ACCOUNTING_SYSTEMS: readonly AccountingSystem[] = ['QUICKBOOKS', 'XERO', 'CSV_FILE'];

export const EXPORT_MODES: readonly ExportMode[] = ['FILE_EXPORT', 'API_SYNC'];

export const EXPORT_SCOPES: readonly ExportScopeKey[] = ['invoices', 'payments', 'supplierBills', 'costJournals'];

export const EXPORT_SCHEDULES: readonly ExportSchedule[] = ['MANUAL', 'DAILY_2300', 'WEEKLY_SUN_2300', 'MONTHLY_END'];

export function runStatusTone(status: ExportRunStatus): BadgeTone {
  return status === 'SUCCESS' ? 'ok' : 'crit';
}

export function approvalStatusTone(status: ExportApprovalStatus): BadgeTone {
  return status === 'APPROVED' ? 'ok' : 'warn';
}

export function mappingStatusTone(active: boolean): BadgeTone {
  return active ? 'ok' : 'neutral';
}

function toIntlLocale(locale: string): string {
  if (locale === 'si') return 'si-LK';
  if (locale === 'ta') return 'ta-LK';
  return 'en-GB';
}

/** Formats ISO date-time into compact wireframe style, e.g. "12 Nov 23:00". */
export function formatRunTimestamp(iso: string, locale = 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(toIntlLocale(locale), {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

/** Formats YYYY-MM-DD as DD/MM/YYYY to match S-10.3. */
export function formatIsoDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate || '—';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatPeriodRange(periodStart: string, periodEnd: string): string {
  if (!periodStart && !periodEnd) return '—';
  return `${formatIsoDate(periodStart)} – ${formatIsoDate(periodEnd)}`;
}

export function isConnectionDirty(saved: AccountingConnectionConfig, draft: AccountingConnectionConfig): boolean {
  if (
    saved.system !== draft.system ||
    saved.mode !== draft.mode ||
    saved.periodStart !== draft.periodStart ||
    saved.periodEnd !== draft.periodEnd ||
    saved.schedule !== draft.schedule
  ) {
    return true;
  }
  if (saved.scopes.length !== draft.scopes.length) return true;
  const savedSet = new Set(saved.scopes);
  return draft.scopes.some((s) => !savedSet.has(s));
}
