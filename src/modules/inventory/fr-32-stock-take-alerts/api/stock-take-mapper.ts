/**
 * Backend → page shapes for FR-32 (GET /inventory/stock-take/sessions and /lines). Pure, so unit tested.
 */
import type { StockTakeRecord, StockTakeSessionOption, StockTakeStatus } from '../types/stockTake.types';

/** GET /inventory/stock-take/lines (one counted item). */
export interface ApiStockTakeLine {
  id: string;
  sessionId: string;
  sessionNo: string;
  itemCode?: string | null;
  speciesAndSize?: string | null;
  grade?: string | null;
  location?: string | null;
  systemVolumeM3?: number | null;
  physicalVolumeM3?: number | null;
  varianceM3?: number | null;
  variancePercent?: number | null;
  minThresholdM3?: number | null;
  status?: StockTakeStatus | null;
  countedBy?: string | null;
  countedAt?: string | null;
  decisionReason?: string | null;
  adjustmentId?: string | null;
}

/** GET /inventory/stock-take/sessions. */
export interface ApiStockTakeSession {
  id: string;
  sessionNo: string;
  countDate: string;
  locationId?: number | null;
  locationName?: string | null;
  status: 'OPEN' | 'SUBMITTED' | 'APPROVED';
  lineCount: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-11-13' or an ISO date-time → '13 Nov 2026' (the page's date style). */
export function shortDate(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return m ? `${m[3]} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : '';
}

const num = (v: number | null | undefined) => (v == null ? 0 : Number(v));

export function toStockTakeRecord(line: ApiStockTakeLine): StockTakeRecord {
  return {
    id: line.id,
    sessionId: line.sessionNo,
    itemCode: line.itemCode ?? '—',
    speciesAndSize: line.speciesAndSize ?? '—',
    grade: line.grade ?? '—',
    location: line.location ?? '—',
    systemVolumeM3: num(line.systemVolumeM3),
    physicalVolumeM3: num(line.physicalVolumeM3),
    varianceM3: num(line.varianceM3),
    variancePercent: num(line.variancePercent),
    minThresholdM3: num(line.minThresholdM3),
    status: line.status ?? 'MATCHED',
    countedBy: line.countedBy ?? '—',
    countedAt: shortDate(line.countedAt),
    decisionReason: line.decisionReason ?? undefined,
  };
}

/** The picker shows the session number; `id` stays the backend id used in API calls. */
export function toSessionOption(s: ApiStockTakeSession): StockTakeSessionOption {
  return {
    id: s.id,
    sessionNo: s.sessionNo,
    date: shortDate(s.countDate),
    area: s.locationName ?? '—',
    status: s.status === 'APPROVED' ? 'Completed' : 'Active',
  };
}
