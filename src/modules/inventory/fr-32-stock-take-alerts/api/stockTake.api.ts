import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { companyToday } from '@/shared/lib/dates';
import type {
  ReconciliationPayload,
  StockTakeRecord,
  StockTakeSessionOption,
} from '../types/stockTake.types';
import {
  type ApiStockLine,
  type ApiStockTakeLine,
  type ApiStockTakeSession,
  type StockItemOption,
  toStockItemOption,
  toSessionOption,
  toStockTakeRecord,
} from './stock-take-mapper';

const ENDPOINT = '/inventory/stock-take';
const LOCATIONS = '/inventory/stock-by-location/locations';
const STOCK_LINES = '/inventory/stock-lines';

export type { StockItemOption } from './stock-take-mapper';

export interface AddStockTakeCountPayload {
  itemId: number;
  systemM3: number;
  physicalM3: number;
  varianceM3: number;
  variancePct: number;
  minThresholdM3: number;
  decisionReason: string;
  countedAt: string;
}

/** Stock take sessions for the picker, newest first (GET /inventory/stock-take/sessions). */
export async function fetchStockTakeSessions(): Promise<StockTakeSessionOption[]> {
  if (USE_MOCK_API) return INITIAL_SESSIONS;
  const sessions = await api.get<ApiStockTakeSession[]>(`${ENDPOINT}/sessions`);
  return sessions.map(toSessionOption);
}

/** Active locations for a new session (FR-30 locations, GET /inventory/stock-by-location/locations). */
export async function fetchStockTakeLocations(): Promise<{ value: string; label: string }[]> {
  const page = await api.get<{ items: { id: number; name: string; code: string; active: boolean }[] }>(LOCATIONS, {
    query: { pageSize: 100 },
  });
  return page.items.filter((l) => l.active).map((l) => ({ value: String(l.id), label: `${l.name} (${l.code})` }));
}

/** Starts an OPEN stock take session for one location (POST /inventory/stock-take/records). */
export async function createStockTakeSession(locationId: string, countDate: string): Promise<StockTakeSessionOption> {
  const created = await api.post<{ id: number; sessionNo: string; countDate: string; status: ApiStockTakeSession['status'] }>(
    `${ENDPOINT}/records`,
    { locationId: Number(locationId), countDate },
  );
  return toSessionOption({ ...created, id: String(created.id), lineCount: 0 });
}

/** Every stock item with its level and minimum, for counting and low-stock alerts (GET /inventory/stock-lines). */
export async function fetchStockItemOptions(): Promise<StockItemOption[]> {
  if (USE_MOCK_API) {
    return INITIAL_RECORDS.map((r, i) => ({
      id: i + 1,
      itemCode: r.itemCode,
      itemType: 'SAWN',
      speciesAndSize: r.speciesAndSize,
      species: r.speciesAndSize.split(' ')[0],
      grade: r.grade,
      location: r.location,
      systemM3: r.systemVolumeM3,
      minThresholdM3: r.minThresholdM3,
    }));
  }
  return (await api.get<ApiStockLine[]>(STOCK_LINES)).map(toStockItemOption);
}

/** Saves the minimum level of an item (PUT /inventory/stock-take/thresholds/{itemId}). */
export async function saveThreshold(itemId: number, minThresholdM3: number): Promise<void> {
  if (USE_MOCK_API) return;
  await api.put(`${ENDPOINT}/thresholds/${itemId}`, { minThresholdM3 });
}

/** Adds one counted line to an OPEN stock take session (POST /inventory/stock-take/records/{id}/counts). */
export async function addStockTakeCount(
  sessionId: string,
  payload: AddStockTakeCountPayload
): Promise<void> {
  if (USE_MOCK_API) return;
  await api.post(`${ENDPOINT}/records/${sessionId}/counts`, payload);
}

export const INITIAL_SESSIONS: StockTakeSessionOption[] = [
  { id: 'ST-2026-014', date: '13 Nov 2026', area: 'Yard A & Finished Shed', status: 'Active' },
  { id: 'ST-2026-013', date: '01 Nov 2026', area: 'All Locations', status: 'Completed' },
  { id: 'ST-2026-012', date: '15 Oct 2026', area: 'Sawmill WIP Zone', status: 'Completed' },
  { id: 'ST-2026-011', date: '01 Oct 2026', area: 'Yard B Round Logs', status: 'Completed' },
  { id: 'ST-2026-010', date: '15 Sep 2026', area: 'Finished Timber Racks', status: 'Completed' },
];

export const INITIAL_RECORDS: StockTakeRecord[] = [
  {
    id: 'REC-2026-088',
    sessionId: 'ST-2026-014',
    itemCode: 'FT-0110',
    speciesAndSize: 'Mahogany Planks 50x100',
    grade: 'Gr-B',
    location: 'Rack 18',
    systemVolumeM3: 3.0,
    physicalVolumeM3: 3.0,
    varianceM3: 0.0,
    variancePercent: 0.0,
    minThresholdM3: 10.0,
    status: 'LOW_STOCK',
    countedBy: 'Dilini Fernando',
    countedAt: '13 Nov 2026',
  },
  {
    id: 'REC-2026-089',
    sessionId: 'ST-2026-014',
    itemCode: 'FT-0102',
    speciesAndSize: 'Teak Sawn 25x100',
    grade: 'Gr-A',
    location: 'Rack 17',
    systemVolumeM3: 35.0,
    physicalVolumeM3: 33.5,
    varianceM3: -1.5,
    variancePercent: -4.29,
    minThresholdM3: 10.0,
    status: 'VARIANCE',
    countedBy: 'Dilini Fernando',
    countedAt: '13 Nov 2026',
  },
  {
    id: 'REC-2026-090',
    sessionId: 'ST-2026-014',
    itemCode: 'LOG-001',
    speciesAndSize: 'Teak Round Log (5.0m)',
    grade: 'Raw',
    location: 'Yard A',
    systemVolumeM3: 0.63,
    physicalVolumeM3: 0.63,
    varianceM3: 0.0,
    variancePercent: 0.0,
    minThresholdM3: 5.0,
    status: 'MATCHED',
    countedBy: 'Dilini Fernando',
    countedAt: '13 Nov 2026',
  },
  {
    id: 'REC-2026-091',
    sessionId: 'ST-2026-014',
    itemCode: 'FT-0108',
    speciesAndSize: 'Jak Planks 25x150',
    grade: 'Gr-A',
    location: 'Rack 12',
    systemVolumeM3: 4.2,
    physicalVolumeM3: 4.2,
    varianceM3: 0.0,
    variancePercent: 0.0,
    minThresholdM3: 8.0,
    status: 'LOW_STOCK',
    countedBy: 'Dilini Fernando',
    countedAt: '13 Nov 2026',
  },
  {
    id: 'REC-2026-092',
    sessionId: 'ST-2026-014',
    itemCode: 'WIP-007',
    speciesAndSize: 'Teak WIP Beams',
    grade: 'WIP',
    location: 'Sawmill',
    systemVolumeM3: 12.5,
    physicalVolumeM3: 11.8,
    varianceM3: -0.7,
    variancePercent: -5.6,
    minThresholdM3: 5.0,
    status: 'PENDING_APPROVAL',
    countedBy: 'Dilini Fernando',
    countedAt: '13 Nov 2026',
  },
  {
    id: 'REC-2026-093',
    sessionId: 'ST-2026-014',
    itemCode: 'LOG-014',
    speciesAndSize: 'Mahogany Round Log',
    grade: 'Raw',
    location: 'Yard B',
    systemVolumeM3: 1.45,
    physicalVolumeM3: 1.45,
    varianceM3: 0.0,
    variancePercent: 0.0,
    minThresholdM3: 4.0,
    status: 'MATCHED',
    countedBy: 'Dilini Fernando',
    countedAt: '13 Nov 2026',
  },
];

export async function fetchStockTakeRecords(sessionId?: string): Promise<StockTakeRecord[]> {
  if (USE_MOCK_API) {
    return INITIAL_RECORDS;
  }
  // Counted lines of the session (backend id); no id = the newest session.
  const lines = await api.get<ApiStockTakeLine[]>(`${ENDPOINT}/lines`, {
    query: sessionId ? { sessionId } : undefined,
  });
  return lines.map(toStockTakeRecord);
}

export async function approveReconciliation(
  record: StockTakeRecord,
  payload: ReconciliationPayload
): Promise<StockTakeRecord> {
  if (USE_MOCK_API) {
    const isLow = record.physicalVolumeM3 < record.minThresholdM3;
    return {
      ...record,
      systemVolumeM3: record.physicalVolumeM3,
      varianceM3: 0,
      variancePercent: 0,
      status: isLow ? 'LOW_STOCK' : 'MATCHED',
      decisionReason: payload.auditNote,
    };
  }
  // Books the line's variance as a stock adjustment (BR-09); the counter cannot approve it (BR-07, 403).
  const line = await api.post<ApiStockTakeLine>(`${ENDPOINT}/lines/${record.id}/approve`, {
    adjustmentType: payload.adjustmentType,
    reasonCode: payload.reasonCode,
    auditNote: payload.auditNote,
  });
  return toStockTakeRecord(line);
}

export async function rejectReconciliation(
  record: StockTakeRecord,
  reason: string
): Promise<StockTakeRecord> {
  if (USE_MOCK_API) {
    return {
      ...record,
      status: 'PENDING_APPROVAL',
      decisionReason: reason,
    };
  }
  const line = await api.post<ApiStockTakeLine>(`${ENDPOINT}/lines/${record.id}/reject`, { reason });
  return toStockTakeRecord(line);
}

/** Suppliers a purchase order can go to (FR-44). Only approved ones can be picked. */
export async function fetchPoSuppliers(): Promise<{ value: string; label: string }[]> {
  if (USE_MOCK_API) {
    return ['State Timber Corporation', 'Sabaragamuwa Plantation Ltd', 'Central Forestry Suppliers'].map((name) => ({
      value: name,
      label: name,
    }));
  }
  const suppliers = await api.list<{ id: number; name?: string; supplierCode: string }>('/procurement/suppliers', {
    status: 'APPROVED',
  });
  return suppliers.map((s) => ({ value: String(s.id), label: s.name ?? s.supplierCode }));
}

/** A draft purchase order with one line. Returns its number (FR-44 sends it for approval). */
export async function createPurchaseOrder(
  supplierId: string,
  description: string,
  quantityM3: number,
  itemCode: string,
): Promise<string> {
  if (USE_MOCK_API) return '';
  const order = await api.post<{ id: number; poNo: string }>('/procurement/purchase-orders', {
    supplierId: Number(supplierId),
    orderDate: companyToday(),
  });
  const item = (await fetchStockItemOptions()).find((option) => option.itemCode === itemCode);
  await api.post(`/procurement/purchase-orders/${order.id}/lines`, {
    description,
    quantity: quantityM3,
    unit: 'm3',
    stockItemId: item?.id ?? null,
  });
  return order.poNo;
}
