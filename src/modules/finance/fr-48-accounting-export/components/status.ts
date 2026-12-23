import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { Area } from '@/shared/lib/auth/permissions';

import type {
  AccountingConnectionConfig,
  AccountingSystem,
  ExportApprovalStatus,
  ExportMode,
  ExportRun,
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

/** True for completed runs flagged with an overlap exception that still need sign-off. */
export function isPendingExceptionRun(run: ExportRun): boolean {
  return run.status === 'SUCCESS' && run.approvalStatus === 'PENDING' && Boolean(run.overlapFlag);
}

function toIntlLocale(locale: string): string {
  if (locale === 'si') return 'si-LK';
  if (locale === 'ta') return 'ta-LK';
  return 'en-GB';
}

/** Formats ISO date-time into compact wireframe style, e.g. "12 Nov 23:00". */
export function formatRunTimestamp(iso: string, locale = 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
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
  if (!match) return isoDate || '-';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function formatPeriodRange(periodStart: string, periodEnd: string): string {
  if (!periodStart && !periodEnd) return '-';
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

export interface OverlapSummary {
  runs: ExportRun[];
  scopes: ExportScopeKey[];
}

/** Finds prior SUCCESS runs whose accounting period and ledger scopes overlap the draft config. */
export function findOverlapSummary(runs: ExportRun[], config: AccountingConnectionConfig): OverlapSummary {
  if (!config.periodStart || !config.periodEnd || config.scopes.length === 0) {
    return { runs: [], scopes: [] };
  }
  const draftScopes = new Set(config.scopes);
  const overlappingRuns: ExportRun[] = [];
  const overlappingScopes = new Set<ExportScopeKey>();

  for (const run of runs) {
    if (
      run.status !== 'SUCCESS' ||
      !run.periodStart ||
      !run.periodEnd ||
      run.periodStart > config.periodEnd ||
      run.periodEnd < config.periodStart
    ) {
      continue;
    }
    const matched = (run.scopes ?? []).filter((scope) => draftScopes.has(scope));
    if (matched.length > 0) {
      overlappingRuns.push(run);
      matched.forEach((s) => overlappingScopes.add(s));
    }
  }

  return {
    runs: overlappingRuns,
    scopes: EXPORT_SCOPES.filter((s) => overlappingScopes.has(s)),
  };
}

/**
 * reconciliation & exception sign-off evaluation:
 * - Routine non-overlapping runs can be confirmed reconciled directly by any approver (Accountant/Owner).
 * - Flagged overlap exceptions enforce maker-checker separation of duties so another approver signs off.
 */
export function evaluateRunApproval(
  run: ExportRun | null,
  canApprove: boolean,
  currentUserId?: string | number,
): { canSignOff: boolean; selfApprovalBlocked: boolean } {
  if (!run || run.status !== 'SUCCESS' || run.approvalStatus !== 'PENDING' || !canApprove) {
    return { canSignOff: false, selfApprovalBlocked: false };
  }
  const requiresSecondApprover = Boolean(run.overlapFlag);
  const selfTriggered =
    requiresSecondApprover &&
    currentUserId != null &&
    run.triggeredById != null &&
    String(run.triggeredById) === String(currentUserId);
  return { canSignOff: !selfTriggered, selfApprovalBlocked: selfTriggered };
}

export function buildConfigFingerprint(config: AccountingConnectionConfig): string {
  const sortedScopes = [...config.scopes].sort().join(',');
  return `${config.system}|${config.mode}|${config.periodStart}|${config.periodEnd}|${sortedScopes}`;
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `fr48-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
