/** FR-57 import (S-22.7) and changes with approval (S-22.8). */
export interface Difference {
  /** The row the field belongs to (a grade code), when the record holds several. */
  subject?: string;
  field: string;
  from?: string;
  to?: string;
}

export interface PendingChange {
  kind: 'TAX_RATE' | 'GRADE_RULES';
  id: number;
  record: string;
  differences: Difference[];
  /** Missing: applies as soon as it is approved. */
  effectiveFrom?: string;
  requestedBy?: string;
  /** The signed-in user asked for it, so cannot approve it (BR-07). */
  mine: boolean;
}

export interface HistoryEntry {
  id: number;
  at?: string;
  by?: string;
  action: string;
  /** The audited table, e.g. admin.units. */
  list: string;
  record: string;
  differences: Difference[];
}

export interface ImportRow {
  row: number;
  code: string;
  nameEn: string;
  scientificName: string;
  protectedText: string;
  tradeGroup: string;
  density: string;
}

export interface ImportResult {
  total: number;
  ready: number;
  errors: number;
  duplicates: number;
  imported: number;
  rows: { row: number; status: 'MATCHED' | 'FAILED' | 'DUPLICATE'; message?: string }[];
}
