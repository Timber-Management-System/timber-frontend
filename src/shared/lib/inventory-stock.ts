/**
 * Stock lines and the movement ledger, used by the inventory pages (FR-29, 30, 31, 34). Real backend only:
 * each page keeps its own sample data for mock mode.
 */
import { api } from '@/shared/lib/api-client';

export interface StockHold {
  id: number;
  referenceType: string | null;
  reference: string;
  quantityM3: number;
}

export interface StockLineDto {
  id: number;
  code: string;
  itemType: string | null;
  species: string | null;
  grade: string | null;
  size: string | null;
  lengthM: number | null;
  locationId: number | null;
  location: string | null;
  locationType: string | null;
  onHandM3: number;
  reservedM3: number;
  onHandQty: number;
  reservedQty: number;
  minThresholdM3: number | null;
  unitCost: number | null;
  batchNo: string | null;
  logCode: string | null;
  createdAt: string;
  updatedAt: string;
  reservations: StockHold[];
}

export interface StockLineBody {
  itemType: 'LOG' | 'WIP' | 'SAWN';
  code?: string;
  species: string;
  grade?: string;
  size?: string;
  lengthM?: number;
  location: string;
  quantityM3: number;
  minThresholdM3?: number;
}

export type LedgerType = 'RECEIVE' | 'TRANSFER' | 'ISSUE' | 'ADJUST' | 'SCRAP';

export interface LedgerEntryDto {
  key: string;
  number: string;
  itemId: number;
  itemCode: string;
  type: string | null;
  fromLocation: string | null;
  toLocation: string | null;
  quantityM3: number;
  direction: number | null;
  user: string;
  at: string;
  reason: string | null;
  reference: string | null;
  status: 'POSTED' | 'PENDING' | 'BLOCKED' | 'REJECTED';
  adjustmentId: number | null;
  version: number | null;
}

export interface LedgerBody {
  itemId: number;
  type: LedgerType;
  quantityM3: number;
  direction?: 'increase' | 'decrease';
  toLocation?: string;
  reason?: string;
  reference?: string;
}

/** The three stages the screens show, from the free-text item type in the database. */
export function stageOf(itemType: string | null): 'LOG' | 'WIP' | 'SAWN' {
  const value = (itemType ?? '').toUpperCase();
  if (value.includes('LOG')) return 'LOG';
  if (value.includes('WIP') || value.includes('PROGRESS')) return 'WIP';
  return 'SAWN';
}

const LINES = '/inventory/stock-lines';
const LEDGER = '/inventory/stock-ledger';
const HOLDS = '/inventory/stock-holds';
const ADJUSTMENTS = '/inventory/stock-movements/adjustments';

export const listStockLines = () => api.get<StockLineDto[]>(LINES);
export const createStockLine = (body: StockLineBody) => api.post<StockLineDto>(LINES, body);
export const updateStockLine = (id: number | string, body: StockLineBody) =>
  api.put<StockLineDto>(`${LINES}/${id}`, body);

export const reserveStockLine = (itemId: number, quantityM3: number, reference: string) =>
  api.post<void>(HOLDS, { itemId, quantityM3, reference });
export const releaseHold = (holdId: number, quantityM3: number) =>
  api.post<void>(`${HOLDS}/${holdId}/release`, { quantityM3 });

export const listLedger = () => api.get<LedgerEntryDto[]>(LEDGER);
export const recordLedger = (body: LedgerBody) => api.post<LedgerEntryDto>(LEDGER, body);
export const approveAdjustment = (id: number, version: number) =>
  api.post<unknown>(`${ADJUSTMENTS}/${id}/approve`, { version });
export const rejectAdjustment = (id: number, version: number, reason: string) =>
  api.post<unknown>(`${ADJUSTMENTS}/${id}/reject`, { version, reason });
