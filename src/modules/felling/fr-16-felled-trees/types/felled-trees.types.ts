/**
 * FR-16 · Felled trees: one record per tree cut down, linked to its FR-11 survey record, the FR-10
 * lot, the FR-05 permit (its volume is taken from the FR-06 quota) and the FR-15 work order.
 * Field names are the frontend's proposal until the backend publishes its DTO.
 */

/** PENDING_LOGS → LOGGED when FR-17 tags its logs. VOIDED = recorded by mistake (BR-09: never deleted). */
export type FelledTreeStatus = 'PENDING_LOGS' | 'LOGGED' | 'VOIDED';

export type FelledTreeAction = 'RECORDED' | 'CORRECTED' | 'VOIDED' | 'LOGGED';

export interface FelledTreeEvent {
  action: FelledTreeAction;
  by: string;
  /** ISO date-time. */
  at: string;
  /** Reason (corrections, voids). */
  note?: string;
  /** For corrections: what changed, with i18n keys for the field names. */
  changes?: { key: string; from: string; to: string }[];
  /** What happened to the permit quota (FR-06), as an i18n key + values. */
  quota?: { key: string; values?: Record<string, string | number> };
}

export interface FelledTree {
  id: string;
  /** Shown to users, e.g. "FT-2026-0041". Given by the system. */
  recordId: string;
  /** "YYYY-MM-DD". */
  fellingDate: string;
  /** FR-15 work order, when the felling was planned in one. */
  workOrderId?: string;
  workOrderRef?: string;
  siteLotId: string;
  siteLot: string;
  permitId: string;
  /** FR-11 survey record id and its tree number ("TREE-031"). */
  treeRecordId: string;
  treeId: string;
  species: string;
  teamId: string;
  fellingTeam: string;
  coordinator: string;
  /** Metres. */
  actualLength: number;
  /** Centimetres, mid-length. */
  actualDiameter: number;
  /** m³ (Huber: π × (d/2)² × L). */
  volumeM3: number;
  /** Logs the stem is cut into (FR-17 tags them). */
  logCount: number;
  remarks: string;
  status: FelledTreeStatus;
  /** FR-06 felling entries that took this volume from the permit quota. */
  quotaEntryRefs: string[];
  recordedBy: string;
  /** ISO date-time. */
  recordedAt: string;
  history: FelledTreeEvent[];
}

/** What the form sends; site, permit, species and team names are looked up by the system. */
export interface FelledTreeInput {
  fellingDate: string;
  workOrderId: string;
  treeRecordId: string;
  teamId: string;
  coordinator: string;
  actualLength: number;
  actualDiameter: number;
  logCount: number;
  remarks: string;
}

/** Form values are text while typing. */
export interface FelledTreeFormValues {
  fellingDate: string;
  workOrderId: string;
  siteLotId: string;
  treeRecordId: string;
  teamId: string;
  coordinator: string;
  actualLength: string;
  actualDiameter: string;
  logCount: string;
  remarks: string;
  /** Corrections only (BR-09). */
  reason: string;
}
