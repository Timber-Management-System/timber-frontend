export type AccountingSystem = 'QUICKBOOKS' | 'XERO' | 'CSV_FILE';

export type ExportMode = 'FILE_EXPORT' | 'API_SYNC';

export type ExportDownloadFormat = 'csv' | 'json';

export type ExportSchedule = 'MANUAL' | 'DAILY_2300' | 'WEEKLY_SUN_2300' | 'MONTHLY_END';

export type ExportScopeKey = 'invoices' | 'payments' | 'supplierBills' | 'costJournals';

export type ExportRunStatus = 'SUCCESS' | 'FAILED';

export type ExportApprovalStatus = 'PENDING' | 'APPROVED';

export interface AccountingConnectionConfig {
  system: AccountingSystem;
  mode: ExportMode;
  scopes: ExportScopeKey[];
  /** ISO date string: YYYY-MM-DD */
  periodStart: string;
  /** ISO date string: YYYY-MM-DD */
  periodEnd: string;
  schedule: ExportSchedule;
  updatedAt: string;
  updatedBy: string;
}

export interface ConnectionTestResult {
  ok: boolean;
  checkedAt: string;
  latencyMs: number;
  system: AccountingSystem;
  mode: ExportMode;
  messageKey: string;
}

export interface AccountMapping {
  id: string;
  systemItem: string;
  accountCode: string;
  accountName: string;
  active: boolean;
  updatedAt: string;
  adjustmentReason?: string;
}

export interface AccountMappingInput {
  systemItem: string;
  accountCode: string;
  accountName: string;
}

/** Point-in-time snapshot of active account mappings captured when an export batch runs. */
export interface AccountMappingSnapshot {
  systemItem: string;
  accountCode: string;
  accountName: string;
}

export interface ExportRun {
  id: string;
  reference: string;
  /** ISO date-time string */
  ranAt: string;
  system: AccountingSystem;
  mode: ExportMode;
  periodStart: string;
  periodEnd: string;
  scopes: ExportScopeKey[];
  /** null when status === 'FAILED' */
  recordCount: number | null;
  status: ExportRunStatus;
  approvalStatus: ExportApprovalStatus;
  triggeredBy: string;
  /** Session user ID for exception maker-checker enforcement; undefined for scheduled runs. */
  triggeredById?: string;
  /** Client-generated key to prevent duplicate batch creation on double-submit/retry. */
  idempotencyKey?: string;
  /** True when the run overlapped a prior SUCCESS batch's period and ledger scope(s). */
  overlapFlag?: boolean;
  /** Prior batch references overlapped at execution time. */
  overlapRefs?: string[];
  /** Optional accountant note explaining why an overlapping batch was re-exported. */
  overlapReason?: string;
  approvedBy?: string;
  approvedById?: string;
  approvedAt?: string;
  approvalNote?: string;
  errorMessage?: string;
  fileName?: string;
  mappingSnapshot?: AccountMappingSnapshot[];
}

export interface AccountingExportWorkspace {
  config: AccountingConnectionConfig;
  mappings: AccountMapping[];
  runs: ExportRun[];
}

export type AccountingExportPopup =
  | { type: 'none' }
  | { type: 'run-confirm' }
  | { type: 'run-details'; runId: string }
  | { type: 'mapping-form'; mappingId?: string }
  | { type: 'mapping-toggle'; mappingId: string };
