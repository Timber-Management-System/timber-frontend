/**
 * FR-17 · Log IDs and QR tags: each felled tree (FR-16) is cross-cut into logs; every log gets a
 * unique ID (BR-03) printed on a QR tag that stays with it through transport, the yard and the
 * sawmill. Field names are the frontend's proposal until the backend publishes its DTO.
 */
export type LogTagStatus = 'ACTIVE' | 'VOIDED';

export type LogTagAction = 'TAGGED' | 'PRINTED' | 'CORRECTED' | 'VOIDED';

export interface LogTagEvent {
  action: LogTagAction;
  by: string;
  /** ISO date-time. */
  at: string;
  note?: string;
  /** Corrections: i18n key of the field, old and new value. */
  changes?: { key: string; from: string; to: string }[];
}

export interface LogTag {
  id: string;
  /** Unique log ID on the QR tag, e.g. "LOG-2026-0101" (BR-03). */
  logId: string;
  /** FR-16 felled tree record. */
  felledRecordId: string;
  felledRef: string;
  treeId: string;
  species: string;
  permitId: string;
  siteLot: string;
  /** This is log `sequence` of `ofLogs` cut from the tree. */
  sequence: number;
  ofLogs: number;
  /** Metres. */
  length: number;
  /** Centimetres, mid-length. */
  diameter: number;
  /** m³ (BR-13). */
  volumeM3: number;
  remarks: string;
  status: LogTagStatus;
  /** Backend only: where the log is now (ACTIVE, IN_TRANSIT, RECEIVED, PROCESSED or VOIDED). */
  stage?: string;
  /** How many times the tag was printed (0 = not printed yet). */
  printCount: number;
  lastPrintedAt?: string;
  createdBy: string;
  /** ISO date-time. */
  createdAt: string;
  history: LogTagEvent[];
}

/** One log in the "Tag logs" form, as typed. */
export interface LogPieceValues {
  length: string;
  diameter: string;
}

export interface TagLogsFormValues {
  felledRecordId: string;
  pieces: LogPieceValues[];
  remarks: string;
}

export interface LogPiece {
  length: number;
  diameter: number;
}
