export const AUDIT_ACTIONS = ['CREATE', 'UPDATE', 'DELETE', 'APPROVE', 'LOGIN'] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditChange {
  field: string;
  oldValue: string | null;
  newValue: string | null;
}

export interface AuditEntry {
  id: number;
  createdAt: string; 
  userName: string;
  userRole: string;
  ipAddress: string | null;
  module: string;
  recordType: string | null;
  recordId: string | null; 
  action: AuditAction;
  summary: string;
  changes: AuditChange[];
  reason: string | null;
}

export interface AuditFilters {
  q?: string; 
  dateFrom?: string; 
  dateTo?: string; 
  user?: string;
  module?: string;
  action?: AuditAction;
  recordId?: string;
}

export interface AuditLogPage {
  items: AuditEntry[];
  page: number; 
  pageSize: number;
  totalItems: number;
}

export interface AuditSummary {
  events: number;
  users: number; 
  updates: number;
  approvals: number;
}