import { readMock, writeMock } from '@/shared/lib/mock-store';

import { nextMovementId } from '../schemas/movement';
import type { StockLine, StockMovement } from '../types';

/**
 * Sample data so the page works before the backend exists. The stock lines and the movement ledger
 * are kept in the shared mock store, so other modules can post to the same ledger (FR-41 returns).
 * Backend integration: replace with calls to the inventory API (see docs/api/). Do not invent endpoints.
 */
const STOCK_KEY = 'inventory.fr31.stock.v1';
const MOVEMENTS_KEY = 'inventory.fr31.movements.v1';
const SAMPLE_STOCK: StockLine[] = [
  {
    id: 'i1',
    code: 'LOG-001',
    species: 'Teak',
    grade: null,
    size: '5.0 m',
    location: 'Yard A',
    onHandM3: 0.63,
    reservedM3: 0,
  },
  {
    id: 'i2',
    code: 'LOG-002',
    species: 'Teak',
    grade: null,
    size: '4.0 m',
    location: 'Yard A',
    onHandM3: 0.45,
    reservedM3: 0,
  },
  {
    id: 'i3',
    code: 'LOG-003',
    species: 'Mahogany',
    grade: null,
    size: '4.5 m',
    location: 'Yard B',
    onHandM3: 0.52,
    reservedM3: 0,
  },
  {
    id: 'i4',
    code: 'LOG-004',
    species: 'Jak',
    grade: null,
    size: '5.0 m',
    location: 'Yard B',
    onHandM3: 0.71,
    reservedM3: 0,
  },
  {
    id: 'i5',
    code: 'FT-0101',
    species: 'Teak',
    grade: 'A',
    size: '50×150×3000',
    location: 'Rack 17',
    onHandM3: 24.0,
    reservedM3: 12.0,
  },
  {
    id: 'i6',
    code: 'FT-0102',
    species: 'Teak',
    grade: 'A',
    size: '25×100×3000',
    location: 'Rack 17',
    onHandM3: 35.0,
    reservedM3: 0,
  },
  {
    id: 'i7',
    code: 'FT-0110',
    species: 'Mahogany',
    grade: 'B',
    size: '50×100×2400',
    location: 'Rack 18',
    onHandM3: 3.0,
    reservedM3: 0,
  },
  {
    id: 'i8',
    code: 'FT-0120',
    species: 'Jak',
    grade: 'C',
    size: '25×150×3000',
    location: 'Rack 18',
    onHandM3: 18.5,
    reservedM3: 0,
  },
];

const SAMPLE_MOVEMENTS: StockMovement[] = [
  {
    id: 'MV-2026-006',
    type: 'issue',
    itemId: 'i7',
    itemCode: 'FT-0110',
    fromLocation: 'Rack 18',
    toLocation: null,
    qtyM3: 5.0,
    user: 'Amali Jayasinghe',
    at: '2026-11-19T05:10:00Z',
    reason: '',
    reference: 'SO-118',
    status: 'blocked',
    violation: { kind: 'available', availableM3: 3, reservedM3: 0 },
  },
  {
    id: 'MV-2026-005',
    type: 'scrap',
    itemId: 'i8',
    itemCode: 'FT-0120',
    fromLocation: 'Rack 18',
    toLocation: null,
    qtyM3: 0.8,
    user: 'Dilini Fernando',
    at: '2026-11-19T04:20:00Z',
    reason: 'Water damage on bottom layer',
    reference: '',
    status: 'pending',
  },
  {
    id: 'MV-2026-004',
    type: 'adjust',
    itemId: 'i6',
    itemCode: 'FT-0102',
    fromLocation: 'Rack 17',
    toLocation: null,
    qtyM3: 0.5,
    direction: 'decrease',
    user: 'Dilini Fernando',
    at: '2026-11-19T03:55:00Z',
    reason: 'Stock take variance',
    reference: '',
    status: 'pending',
  },
  {
    id: 'MV-2026-003',
    type: 'transfer',
    itemId: 'i1',
    itemCode: 'LOG-001',
    fromLocation: 'Yard B',
    toLocation: 'Yard A',
    qtyM3: 0.63,
    user: 'Dilini Fernando',
    at: '2026-11-19T03:42:00Z',
    reason: '',
    reference: '',
    status: 'posted',
  },
  {
    id: 'MV-2026-002',
    type: 'receive',
    itemId: 'i2',
    itemCode: 'LOG-002',
    fromLocation: null,
    toLocation: 'Yard A',
    qtyM3: 0.45,
    user: 'Dilini Fernando',
    at: '2026-11-18T10:05:00Z',
    reason: '',
    reference: 'TRP-014',
    status: 'posted',
  },
  {
    id: 'MV-2026-001',
    type: 'issue',
    itemId: 'i5',
    itemCode: 'FT-0101',
    fromLocation: 'Rack 17',
    toLocation: null,
    qtyM3: 12.0,
    user: 'Amali Jayasinghe',
    at: '2026-11-18T08:30:00Z',
    reason: '',
    reference: 'SO-117',
    status: 'posted',
  },
];

/** The sample data, for the first render on the server (the browser store is read after mounting). */
export const getStockLines = (): StockLine[] => SAMPLE_STOCK;
export const getMovements = (): StockMovement[] => SAMPLE_MOVEMENTS;

export const readStockLines = (): StockLine[] => readMock(STOCK_KEY, () => SAMPLE_STOCK);
export const readMovements = (): StockMovement[] => readMock(MOVEMENTS_KEY, () => SAMPLE_MOVEMENTS);

export function saveLedger(items: StockLine[], movements: StockMovement[]): void {
  writeMock(STOCK_KEY, items);
  writeMock(MOVEMENTS_KEY, movements);
}

/** Where accepted customer returns are put until they are moved or sold again. */
export const RETURNS_LOCATION = 'Returns bay';

export interface ReturnReceipt {
  /** The return case, e.g. "RC-2026-014". One receipt per case: posting twice does nothing. */
  reference: string;
  /** Item text from the invoice, e.g. 'Teak sawn timber 2" × 6"'. */
  description: string;
  qtyM3: number;
  /** null = back to stock as sold; "C" = re-graded. */
  grade: string | null;
  by: string;
  reason: string;
}

/**
 * FR-41 → FR-31: accepted returned timber goes back into stock as a posted "receive" movement on its
 * own stock line in the returns bay (BR-09: a new ledger entry, nothing is changed). Stock only goes
 * up here, so BR-05 cannot be broken. Returns the movement, or the earlier one for the same case.
 * PROPOSED for the backend: the return inspection / approval posts this in the same transaction.
 */
export function postReturnReceipt(input: ReturnReceipt): StockMovement | null {
  if (!(input.qtyM3 > 0)) return null;
  const items = readStockLines();
  const movements = readMovements();
  const earlier = movements.find((m) => m.type === 'receive' && m.reference === input.reference);
  if (earlier) return earlier;

  const code = `RET-${input.reference}`;
  const species = input.description.trim().split(/\s+/)[0] ?? '';
  const line: StockLine = items.find((i) => i.code === code) ?? {
    id: `ret-${input.reference}`,
    code,
    species,
    grade: input.grade,
    size: input.description.trim().slice(species.length).trim(),
    location: RETURNS_LOCATION,
    onHandM3: 0,
    reservedM3: 0,
  };
  const movement: StockMovement = {
    id: nextMovementId(movements),
    type: 'receive',
    itemId: line.id,
    itemCode: line.code,
    fromLocation: null,
    toLocation: RETURNS_LOCATION,
    qtyM3: Math.round(input.qtyM3 * 1000) / 1000,
    user: input.by,
    at: new Date().toISOString(),
    reason: input.reason,
    reference: input.reference,
    status: 'posted',
  };
  const updated = { ...line, onHandM3: Math.round((line.onHandM3 + movement.qtyM3) * 1000) / 1000 };
  saveLedger(
    items.some((i) => i.id === line.id) ? items.map((i) => (i.id === line.id ? updated : i)) : [...items, updated],
    [movement, ...movements],
  );
  return movement;
}
