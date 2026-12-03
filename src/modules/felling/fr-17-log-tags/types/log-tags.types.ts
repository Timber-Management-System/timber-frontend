/**
 * Temporary frontend types for FR-17.
 * Update these types when the backend DTO is confirmed.
 */

export type QRStatus = 'GENERATED' | 'PENDING';

export interface LogRecord {
  id: string;
  logId: string;
  treeId: string;
  permitId: string;
  length: number;
  diameter: number;
  qrStatus: QRStatus;
  remarks?: string;
}

export interface LogRecordCreateInput {
  treeId: string;
  permitId: string;
  length: number;
  diameter: number;
  remarks?: string;
}

export type LogRecordUpdateInput = LogRecordCreateInput;