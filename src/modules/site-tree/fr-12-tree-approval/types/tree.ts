/**
 * FR-12 · Tree approval – data shapes. The queue is the FR-11 survey (one row per surveyed tree),
 * joined with its FR-10 lot, the lot's FR-05/FR-06 permit and the FR-13 protected list.
 */

/** PENDING = FR-11 "PENDING_APPROVAL". PROTECTED and FELLED come from FR-11 / FR-16 and cannot be decided here. */
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PROTECTED' | 'FELLED';

export type ApprovalAction = 'APPROVED' | 'REJECTED' | 'REOPENED';

/** One decision on a tree. Kept forever (BR-09): a decision is changed by re-opening, never deleted. */
export interface ApprovalEvent {
  action: ApprovalAction;
  by: string;
  /** ISO date-time. */
  at: string;
  /** Rejection / re-open reason, or the approver's note. */
  note: string;
}

/** The permit figures the checks need (FR-06 quota permit). */
export interface PermitSnapshot {
  reference: string;
  status: string;
  validUntil: string;
  species: string[];
  allocatedM3: number;
  usedM3: number;
}

export interface Tree {
  /** FR-11 record id. */
  id: string;
  /** Shown to users, e.g. "TREE-031". */
  treeCode: string;
  species: string;
  siteLotId: string;
  lot: string;
  latitude: number;
  longitude: number;
  girthCm: number;
  heightM: number;
  /** BR-13 estimate from the survey. */
  volumeM3: number;
  photo: string;
  notes: string;
  surveyedBy: string;
  surveyedAt: string;
  status: ApprovalStatus;
  /** Lot's permit reference, e.g. "FP-2026-003"; '' when the lot has none. */
  permitId: string;
  permit: PermitSnapshot | null;
  /** Volume of APPROVED trees on the same permit that are not felled yet (already promised from the quota). */
  committedM3: number;
  /** Quota still free for new approvals = allocated − used − committed. */
  quotaLeftM3: number;
  isProtected: boolean;
  /** FR-13 "RESTRICTED": allowed with a permit, shown as a warning. */
  isRestricted: boolean;
  history: ApprovalEvent[];
  /** Set by the backend (optimistic lock). */
  version?: number;
}

export type ApprovalCheckKey =
  | 'notProtected'
  | 'validPermit'
  | 'speciesOnPermit'
  | 'quotaEnough'
  | 'surveyComplete'
  | 'photoGps'
  | 'independentReviewer';

export interface ApprovalCheck {
  key: ApprovalCheckKey;
  passed: boolean;
  /** Which business rule the check comes from, shown next to it. */
  rule?: string;
  /** Values for the translated text, e.g. { permit: 'FP-2026-001' }. */
  values?: Record<string, string | number>;
}
