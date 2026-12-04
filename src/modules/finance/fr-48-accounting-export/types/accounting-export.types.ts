export type AccountingSystem = 'QUICKBOOKS' | 'XERO' | 'CSV_FILE';

export type ExportMode = 'FILE_EXPORT' | 'API_SYNC';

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
  approvedBy?: string;
  approvedAt?: string;
  approvalNote?: string;
  errorMessage?: string;
  fileName?: string;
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
