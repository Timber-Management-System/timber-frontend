/**
 * FR-29 data layer. MOCK ONLY.
 *
 * Components and the hook read stock through this file, so the real backend call can replace the mock
 * here later without touching the UI. No endpoint is invented: the inventory contract is not in
 * docs/api/ yet. When it exists, set USE_MOCK = false and call `api` from '@/shared/lib/api-client'.
 */
import { MOCK_INITIAL_HISTORY, MOCK_STOCK_RECORDS, MOCK_TRACEABILITY } from '../data/mock-stock';
import { MOCK_LOCATIONS } from '../data/mock-locations';
import type { StockLocation, StockMovementHistory, StockRecord, StockTraceability } from '../types';

const USE_MOCK = true; // TODO: false once the inventory endpoint exists (needs the backend contract first)

export interface StockSnapshot {
  records: StockRecord[];
  locations: StockLocation[];
  traceability: Record<string, StockTraceability>;
  history: Record<string, StockMovementHistory[]>;
}

/** Synchronous because it is mock data. A real version becomes async and the hook adds loading/error state. */
export function loadStockSnapshot(): StockSnapshot {
  if (!USE_MOCK) throw new Error('Inventory backend is not connected yet.');
  return {
    records: MOCK_STOCK_RECORDS,
    locations: MOCK_LOCATIONS,
    traceability: MOCK_TRACEABILITY,
    history: MOCK_INITIAL_HISTORY,
  };
}
