/**
 * FR-29 Stock Overview – TypeScript types.
 *
 * Internal values (RAW_LOG, LOW_STOCK …) are kept apart from display labels, which live in
 * utils/stock-helpers.ts. Field names are a frontend-only mock contract: they are NOT matched to a
 * backend DTO yet (docs/api/ has no inventory contract).
 */

export type StockType = 'RAW_LOG' | 'WORK_IN_PROGRESS' | 'FINISHED_TIMBER';
export type StockStatus = 'AVAILABLE' | 'RESERVED' | 'PROCESSING' | 'PENDING' | 'LOW_STOCK';
export type StockGrade = 'A' | 'B' | 'C' | 'NOT_GRADED';

export type StockLocationKind = 'YARD' | 'SAWMILL' | 'KILN' | 'RACK';

export interface StockLocation {
  id: string;
  /** Display name, e.g. 'Yard A · Zone 2'. */
  name: string;
  kind: StockLocationKind;
}

/** One inventory record (a log lot, a work-in-progress batch or a finished-timber batch). */
export interface StockRecord {
  /** Same value as the item code in this mock. */
  id: string;
  /** e.g. LOG-2025-0842, WIP-2025-0318, FT-2025-1264. */
  itemCode: string;
  type: StockType;
  species: string;
  /** Free-text timber type, e.g. 'Round log', 'Planed beam'. Searchable. */
  timberType: string;
  grade: StockGrade;
  /** Display size, e.g. '3.8 m × Ø 42 cm' or '50 × 150 × 2400 mm'. */
  size: string;
  locationId: string;
  /** Total pieces (logs, boards, beams). */
  quantity: number;
  reservedQuantity: number;
  /** Total volume in m³. */
  volume: number;
  /** Reserved volume in m³. Available volume = volume − reservedVolume. */
  reservedVolume: number;
  /** Stored, not derived: the wireframe shows statuses that no documented rule produces. */
  status: StockStatus;
  /** Batch ID for WIP and finished timber; null for raw logs. */
  batchId: string | null;
  /** Log this stock came from (search by related log ID). */
  relatedLogId: string | null;
  /** Mock "last updated" age. 0 means "just now". */
  updatedMinutesAgo: number;
}

export interface StockFilters {
  /** Item code / batch ID / species / timber type / related log ID. */
  search: string;
  type: StockType | 'ALL';
  species: string | 'ALL';
  grade: StockGrade | 'ALL';
  locationId: string | 'ALL';
  status: StockStatus | 'ALL';
}

/** Tab ids of the Current Stock section. */
export type StockCategory = 'ALL' | StockType;

export interface StockStats {
  rawLogCount: number;
  rawLogVolume: number;
  wipBatchCount: number;
  wipVolume: number;
  finishedVolume: number;
  finishedItemCount: number;
  reservedVolume: number;
  reservedRecordCount: number;
}

export interface StockSummary {
  available: { quantity: number; volume: number };
  reserved: { quantity: number; volume: number };
  total: { quantity: number; volume: number };
}

export interface StockTraceability {
  originalTreeId: string | null;
  permitId: string | null;
  logId: string | null;
  productionOrder: string | null;
  qualityInspection: 'Pending' | 'Passed' | 'Not required';
}

export type StockMovementKind = 'RECEIVED' | 'TRANSFER' | 'VERIFIED' | 'ADJUSTMENT_REQUESTED';

export interface StockMovementHistory {
  id: string;
  itemId: string;
  kind: StockMovementKind;
  title: string;
  /** Local date-time as 'YYYY-MM-DDTHH:mm' (no timezone, so server and browser render the same text). */
  timestamp: string;
  /** Person or 'System'. */
  actor: string;
  /** Related location name, where applicable. */
  locationName?: string;
}

/** A transfer recorded through the mock Stock Movement modal. */
export interface StockMovement {
  id: string;
  itemId: string;
  sourceLocationId: string;
  destinationLocationId: string;
  quantity: number;
  volume: number;
  remarks: string;
  timestamp: string;
  actor: string;
}

export type StockAdjustmentStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';

export type StockAdjustmentType = 'COUNT_CORRECTION' | 'DAMAGE_WRITE_OFF' | 'FOUND_STOCK';

/** A request for a stock change. In FR-29 it stays PENDING_APPROVAL and never changes stock. */
export interface StockAdjustment {
  id: string;
  itemId: string;
  type: StockAdjustmentType;
  /** Signed: negative reduces stock, positive increases it. */
  quantity: number;
  volume: number;
  reason: string;
  status: StockAdjustmentStatus;
  requestedAt: string;
  requestedBy: string;
}

export interface StockInformation {
  received: number;
  processed: number;
  reserved: number;
  dispatched: number;
  available: number;
}

/** Everything the details drawer shows for one record. */
export interface StockDetails {
  record: StockRecord;
  location: StockLocation | null;
  traceability: StockTraceability;
  information: StockInformation;
  history: StockMovementHistory[];
  pendingAdjustments: StockAdjustment[];
}

/* ---- Form values & validation ---- */

export interface StockMovementFormValues {
  itemId: string;
  destinationLocationId: string;
  /** Kept as text while typing. */
  quantity: string;
  volume: string;
  remarks: string;
}

export interface StockAdjustmentFormValues {
  itemId: string;
  type: StockAdjustmentType;
  /** Signed number as text, e.g. '-2' or '3'. */
  quantity: string;
  volume: string;
  reason: string;
}

export type ValidationErrors<TField extends string> = Partial<Record<TField, string>>;

export type MovementField = 'itemId' | 'destinationLocationId' | 'quantity' | 'volume' | 'remarks';
export type AdjustmentField = 'itemId' | 'type' | 'quantity' | 'volume' | 'reason';

export interface ToastMessage {
  id: number;
  tone: 'success' | 'error' | 'info';
  text: string;
}
