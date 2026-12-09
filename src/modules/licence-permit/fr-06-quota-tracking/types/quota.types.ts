/**
 * FR-06 quota tracking types.
 *
 * NOTE: the backend contract (docs/api/) is not published yet. These shapes are the frontend's
 * PROPOSAL, written down in docs/api/fr-06-fr-07-proposed-contract.md for the backend team.
 * Volumes are cubic metres (m3).
 */
export type QuotaPermitStatus = 'ACTIVE' | 'EXPIRED' | 'SUSPENDED';

export interface QuotaPermit {
  id: string;
  /** Permit number shown to users, e.g. "FP-2026-001". */
  reference: string;
  siteName: string;
  /** Species this permit allows. */
  species: string[];
  allocatedM3: number;
  /** Total of all APPROVED felling entries. Blocked attempts never count. */
  usedM3: number;
  status: QuotaPermitStatus;
  /** First day the permit is valid, "YYYY-MM-DD". */
  validFrom: string;
  /** Last day the permit is valid, "YYYY-MM-DD". */
  validUntil: string;
  /** Changes every time `usedM3` changes. Sent back on submit so the server can detect stale data. */
  version: number;
}

export type FellingEntryStatus = 'APPROVED' | 'BLOCKED';

export interface FellingEntry {
  id: string;
  /** Entry number shown to users, e.g. "FEL-2026-0042". */
  reference: string;
  permitId: string;
  /** "YYYY-MM-DD". */
  fellingDate: string;
  siteName: string;
  species: string;
  logCount: number;
  volumeM3: number;
  /** Permit quota left right after this entry (unchanged for blocked entries). */
  remainingAfterM3: number;
  status: FellingEntryStatus;
  /** Why the entry was blocked (blocked entries only): the server's text, and its code for t(`quota.failure.${code}`). */
  blockedReason?: string;
  blockedCode?: QuotaErrorCode;
  recordedBy: string;
  /** ISO date-time. */
  recordedAt: string;
}

/** What the form sends. The officer comes from the login session on the server, not from the form. */
export interface FellingEntryInput {
  permitId: string;
  fellingDate: string;
  species: string;
  logCount: number;
  volumeM3: number;
  /** The permit version the user was looking at. */
  expectedPermitVersion: number;
  /** One per form opening. Sent as the Idempotency-Key header so a double submit saves once. */
  idempotencyKey: string;
}

export interface RecordFellingResult {
  entry: FellingEntry;
  permit: QuotaPermit;
}

/** Error codes the quota API can answer with (proposed contract). */
export type QuotaErrorCode =
  | 'QUOTA_EXCEEDED'
  | 'QUOTA_EXHAUSTED'
  | 'QUOTA_CHANGED'
  | 'PERMIT_NOT_ACTIVE'
  | 'DOCUMENT_EXPIRED'
  | 'INVALID_INPUT'
  | 'UNKNOWN';

export interface QuotaApiFailure {
  code: QuotaErrorCode;
  message: string;
  /** Present for QUOTA_EXCEEDED / QUOTA_EXHAUSTED: the server's own figures. */
  availableM3?: number;
  requestedM3?: number;
}
