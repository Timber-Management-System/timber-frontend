export type StockTakeStatus =
  | 'LOW_STOCK'
  | 'VARIANCE'
  | 'MATCHED'
  | 'PENDING_APPROVAL';

export interface StockTakeRecord {
  id: string;
  sessionId: string;
  itemCode: string;
  speciesAndSize: string;
  grade: string;
  location: string;
  systemVolumeM3: number;
  physicalVolumeM3: number;
  varianceM3: number;
  variancePercent: number;
  minThresholdM3: number;
  status: StockTakeStatus;
  countedBy: string;
  countedAt: string;
  decisionReason?: string;
}

export interface ReconciliationPayload {
  recordId: string;
  adjustmentType: 'WRITE_OFF_SHRINKAGE' | 'COUNT_CORRECTION' | 'DAMAGE_SCRAP';
  reasonCode: string;
  auditNote: string;
  notifyOnLowStock: boolean;
}

export interface StockTakeSessionOption {
  id: string;
  /** Shown instead of id when set (backend sessions: id is the database id, sessionNo the reference). */
  sessionNo?: string;
  date: string;
  area: string;
  status: 'Active' | 'Completed';
}