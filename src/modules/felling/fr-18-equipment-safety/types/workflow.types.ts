/**
 * Approval workflow shared by equipment usage and labour records.
 * Records are never deleted (BR-09):
 *   DRAFT → SUBMITTED → APPROVED (locked)
 *   SUBMITTED → DRAFT (returned for correction)
 *   DRAFT | SUBMITTED → VOID (with a reason)
 */
export const RECORD_STATUSES = ['DRAFT', 'SUBMITTED', 'APPROVED', 'VOID'] as const;
export type RecordStatus = (typeof RECORD_STATUSES)[number];

/** Fields every workflow record carries. */
export interface WorkflowRecord {
  id: string;
  /** Shown in JetBrains Mono, e.g. 'EQU-0012', 'LAB-0004'. */
  reference: string;
  status: RecordStatus;
  recordedBy: string;
  /** Who last changed the details (BR-07: they may not approve it either). */
  lastEditedBy?: string;
  createdAt: string;
  updatedAt: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  returnNote?: string;
  voidReason?: string;
  voidedBy?: string;
}

/** Felling work order a record can be linked to (owned by FR-15; read-only here). */
export interface WorkOrderOption {
  /** Backend id of the work order; set when the options come from the backend. */
  id?: string;
  reference: string;
  siteRef: string;
  siteName: string;
}
