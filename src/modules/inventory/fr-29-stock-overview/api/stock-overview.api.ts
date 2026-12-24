/**
 * FR-29 data layer: sample data in mock mode, the stock lines and movement ledger otherwise.
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import {
  listLedger,
  listStockLines,
  stageOf,
  type LedgerEntryDto,
  type StockLineDto,
} from '@/shared/lib/inventory-stock';

import { MOCK_INITIAL_HISTORY, MOCK_STOCK_RECORDS, MOCK_TRACEABILITY } from '../data/mock-stock';
import { MOCK_LOCATIONS } from '../data/mock-locations';
import type {
  StockAdjustment,
  StockInformation,
  StockLocation,
  StockMovementHistory,
  StockRecord,
  StockTraceability,
} from '../types';

export interface StockSnapshot {
  records: StockRecord[];
  locations: StockLocation[];
  traceability: Record<string, StockTraceability>;
  history: Record<string, StockMovementHistory[]>;
  adjustments: StockAdjustment[];
  /** Real backend only; mock mode derives these from the record. */
  information: Record<string, StockInformation>;
}

interface LocationDto {
  id: number;
  code: string;
  name: string | null;
  type: string | null;
  active: boolean | null;
}

const EMPTY: StockSnapshot = {
  records: [],
  locations: [],
  traceability: {},
  history: {},
  adjustments: [],
  information: {},
};

/** The first render: the sample data in mock mode, nothing until the backend answers otherwise. */
export function initialSnapshot(): StockSnapshot {
  if (!USE_MOCK_API) return EMPTY;
  return {
    ...EMPTY,
    records: MOCK_STOCK_RECORDS,
    locations: MOCK_LOCATIONS,
    traceability: MOCK_TRACEABILITY,
    history: MOCK_INITIAL_HISTORY,
  };
}

const TYPE_OF = { LOG: 'RAW_LOG', WIP: 'WORK_IN_PROGRESS', SAWN: 'FINISHED_TIMBER' } as const;
const round3 = (value: number) => Math.round(value * 1000) / 1000;

function statusOf(line: StockLineDto): StockRecord['status'] {
  if (stageOf(line.itemType) === 'WIP') return 'PROCESSING';
  if (line.onHandM3 <= 0) return 'PENDING';
  if (line.reservedM3 >= line.onHandM3) return 'RESERVED';
  if (line.minThresholdM3 != null && line.onHandM3 <= line.minThresholdM3) return 'LOW_STOCK';
  return 'AVAILABLE';
}

function toRecord(line: StockLineDto): StockRecord {
  const type = TYPE_OF[stageOf(line.itemType)];
  return {
    id: String(line.id),
    itemCode: line.code,
    type,
    species: line.species ?? '-',
    timberType: line.batchNo ?? '',
    grade: line.grade === 'A' || line.grade === 'B' || line.grade === 'C' ? line.grade : 'NOT_GRADED',
    size: line.size ?? (line.lengthM != null ? `${line.lengthM.toFixed(1)} m` : '-'),
    locationId: String(line.locationId ?? ''),
    quantity: line.onHandQty,
    reservedQuantity: line.reservedQty,
    volume: line.onHandM3,
    reservedVolume: line.reservedM3,
    status: statusOf(line),
    batchId: line.batchNo,
    relatedLogId: line.logCode,
    updatedMinutesAgo: Math.max(0, Math.round((Date.now() - Date.parse(line.updatedAt)) / 60000)),
  };
}

const kindOfLocation = (type: string | null): StockLocation['kind'] =>
  type === 'SAWMILL' || type === 'KILN' || type === 'RACK' ? type : 'YARD';

function toHistory(entry: LedgerEntryDto): StockMovementHistory {
  const volume = `${entry.quantityM3.toFixed(2)} m\u00b3`;
  const kind =
    entry.type === 'RECEIVE' ? 'RECEIVED' : entry.type === 'TRANSFER' ? 'TRANSFER' : 'ADJUSTMENT_REQUESTED';
  const sign = entry.direction === -1 ? '\u2212' : '+';
  const title =
    entry.type === 'TRANSFER'
      ? `Transferred to ${entry.toLocation ?? '-'}`
      : entry.type === 'ISSUE'
        ? `Issued ${volume}`
        : `${entry.type === 'SCRAP' ? 'Scrap' : 'Adjustment'} ${sign}${volume} (${entry.status.toLowerCase()})`;
  return {
    id: entry.key,
    itemId: String(entry.itemId),
    kind,
    title,
    timestamp: entry.at.slice(0, 16),
    actor: entry.user || 'System',
    locationName: entry.toLocation ?? undefined,
  };
}

/** Everything the screen shows, from the backend. */
export async function loadLiveSnapshot(): Promise<StockSnapshot> {
  const [lines, ledger, locations] = await Promise.all([
    listStockLines(),
    listLedger(),
    api.list<LocationDto>('/inventory/stock-by-location/locations'),
  ]);
  const snapshot: StockSnapshot = {
    records: lines.map(toRecord),
    locations: locations
      .filter((location) => location.active !== false)
      .map((location) => ({
        id: String(location.id),
        name: location.name ?? location.code,
        kind: kindOfLocation(location.type),
      })),
    traceability: {},
    history: {},
    adjustments: [],
    information: {},
  };
  for (const line of lines) {
    const id = String(line.id);
    const own = ledger.filter((entry) => entry.itemId === line.id);
    const posted = (type: string) =>
      round3(
        own
          .filter((entry) => entry.status === 'POSTED' && entry.type === type)
          .reduce((sum, entry) => sum + entry.quantityM3, 0),
      );
    snapshot.history[id] = own.filter((entry) => entry.status === 'POSTED').map(toHistory);
    snapshot.information[id] = {
      received: posted('RECEIVE'),
      processed: 0,
      reserved: line.reservedM3,
      dispatched: posted('ISSUE'),
      available: round3(line.onHandM3 - line.reservedM3),
    };
    snapshot.traceability[id] = {
      originalTreeId: null,
      permitId: null,
      logId: line.logCode,
      productionOrder: null,
      qualityInspection: 'Pending',
    };
  }
  snapshot.adjustments = ledger
    .filter((entry) => entry.status === 'PENDING' && entry.adjustmentId != null)
    .map((entry) => ({
      id: entry.number,
      itemId: String(entry.itemId),
      type: 'COUNT_CORRECTION',
      quantity: 0,
      volume: (entry.direction ?? 1) * entry.quantityM3,
      reason: entry.reason ?? '',
      status: 'PENDING_APPROVAL',
      requestedAt: entry.at.slice(0, 16),
      requestedBy: entry.user,
    }));
  return snapshot;
}
