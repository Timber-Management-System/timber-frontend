/**
 * FR-57 units, standard sizes and reason codes: /master-data/units, /product-sizes and /reason-codes.
 * Sample data in the browser while NEXT_PUBLIC_USE_MOCK_API=true.
 */
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type {
  ListFailure,
  ProductSize,
  ProductSizeInput,
  ReasonCode,
  ReasonCodeInput,
  Unit,
  UnitInput,
  UnitType,
} from '../types/lists.types';

import { volumeM3 } from './size-volume';

const UNITS = '/master-data/units';
const SIZES = '/master-data/product-sizes';
const REASONS = '/master-data/reason-codes';
const UNITS_KEY = 'master-data-units';
const SIZES_KEY = 'master-data-product-sizes';
const REASONS_KEY = 'master-data-reason-codes';

const BASE_SYMBOL: Record<UnitType, string | undefined> = { VOLUME: 'm³', LENGTH: 'm', COUNT: undefined };

const unit = (
  id: number,
  code: string,
  name: string,
  symbol: string,
  unitType: UnitType,
  factor: number | undefined,
  defaultFor: string,
): Unit => ({
  id,
  code,
  name,
  symbol,
  unitType,
  baseSymbol: BASE_SYMBOL[unitType],
  factor,
  defaultFor,
  active: true,
  base: code === 'M3' || code === 'M',
  version: 0,
});

const seedUnits = (): Unit[] => [
  unit(1, 'M3', 'Cubic metre', 'm³', 'VOLUME', 1, 'Stock, quota, sales'),
  unit(2, 'CFT', 'Cubic foot', 'ft³', 'VOLUME', 0.0283168, 'Display only'),
  unit(3, 'M', 'Metre', 'm', 'LENGTH', 1, 'Log length'),
  unit(4, 'CM', 'Centimetre', 'cm', 'LENGTH', 0.01, 'Girth'),
  unit(5, 'MM', 'Millimetre', 'mm', 'LENGTH', 0.001, 'Sawn timber size'),
  unit(6, 'PCS', 'Piece', 'pcs', 'COUNT', undefined, 'Sawn timber, spares'),
  unit(7, 'BAG', 'Bag', 'bag', 'COUNT', undefined, 'By-products'),
];

const size = (id: number, code: string, product: string, t: number, w: number, l: number): ProductSize => ({
  id,
  code,
  product,
  category: 'SAWN',
  thicknessMm: t,
  widthMm: w,
  lengthMm: l,
  volumeM3: volumeM3(t, w, l),
  unitCode: 'M3',
  unitSymbol: 'm³',
  active: true,
  version: 0,
});

const seedSizes = (): ProductSize[] => [
  size(1, 'PL-25100-30', 'Plank', 25, 100, 3000),
  size(2, 'PL-25150-30', 'Plank', 25, 150, 3000),
  size(3, 'BM-50150-30', 'Beam', 50, 150, 3000),
  size(4, 'BM-75200-36', 'Beam', 75, 200, 3600),
  {
    id: 5,
    code: 'BY-SAW',
    product: 'Sawdust (by-product)',
    category: 'BY_PRODUCT',
    unitCode: 'BAG',
    unitSymbol: 'bag',
    active: true,
    version: 0,
  },
];

const reason = (
  id: number,
  list: ReasonCode['list'],
  code: string,
  text: string,
  needsApproval = false,
  needsPhoto = false,
): ReasonCode => ({ id, list, code, reason: text, needsApproval, needsPhoto, active: true, version: 0 });

const seedReasons = (): ReasonCode[] => [
  reason(1, 'STOCK_ADJUSTMENT', 'ADJ-DMG', 'Damaged in yard', true, true),
  reason(2, 'STOCK_ADJUSTMENT', 'ADJ-CNT', 'Stock-take count difference', true),
  reason(3, 'STOCK_ADJUSTMENT', 'ADJ-REG', 'Re-graded after inspection'),
  reason(4, 'STOCK_ADJUSTMENT', 'ADJ-THF', 'Theft / loss', true, true),
  reason(5, 'MACHINE_DOWNTIME', 'breakdown', 'Breakdown'),
  reason(6, 'MACHINE_DOWNTIME', 'blade-change', 'Blade change'),
  reason(7, 'MACHINE_DOWNTIME', 'power-cut', 'Power cut'),
  reason(8, 'MACHINE_DOWNTIME', 'maintenance', 'Planned maintenance'),
  reason(9, 'MACHINE_DOWNTIME', 'other', 'Other'),
];

export function listFailure(error: unknown): ListFailure {
  const code = error instanceof MockApiError || error instanceof ApiError ? error.code : undefined;
  return code === 'DUPLICATE_CODE' ||
    code === 'VERSION_CONFLICT' ||
    code === 'UNIT_IN_USE' ||
    code === 'VALIDATION_FAILED'
    ? code
    : 'generic';
}

/** Mock save: a new row gets the next id; codes are never reused. */
function mockSave<T extends { id: number; code: string; version: number }>(
  all: T[],
  id: number | undefined,
  input: { code: string },
  build: (nextId: number, old?: T) => T,
): T[] {
  if (id === undefined) {
    if (all.some((r) => r.code.toLowerCase() === input.code.toLowerCase())) {
      throw new MockApiError('DUPLICATE_CODE', 409);
    }
    return [...all, build(Math.max(0, ...all.map((r) => r.id)) + 1)];
  }
  return all.map((r) => (r.id === id ? { ...build(id, r), version: r.version + 1 } : r));
}

export async function listUnits(): Promise<Unit[]> {
  if (!USE_MOCK_API) return api.get<Unit[]>(UNITS);
  await mockDelay();
  return readMock(UNITS_KEY, seedUnits);
}

export async function saveUnit(input: UnitInput, id?: number): Promise<void> {
  if (!USE_MOCK_API) {
    if (id === undefined) await api.post(UNITS, input);
    else await api.put(`${UNITS}/${id}`, input);
    return;
  }
  await mockDelay();
  const sizes = readMock(SIZES_KEY, seedSizes);
  const next = mockSave(readMock(UNITS_KEY, seedUnits), id, input, (newId, old) => {
    const active = input.active ?? old?.active ?? true;
    if (old?.active && !active && sizes.some((s) => s.active && s.unitCode === old.code)) {
      throw new MockApiError('UNIT_IN_USE', 409);
    }
    return {
      ...input,
      id: newId,
      factor: input.unitType === 'COUNT' ? undefined : input.factor,
      baseSymbol: BASE_SYMBOL[input.unitType],
      base: old?.base ?? false,
      active,
      version: 0,
    };
  });
  writeMock(UNITS_KEY, next);
}

export async function listProductSizes(): Promise<ProductSize[]> {
  if (!USE_MOCK_API) return api.get<ProductSize[]>(SIZES);
  await mockDelay();
  return readMock(SIZES_KEY, seedSizes);
}

export async function saveProductSize(input: ProductSizeInput, id?: number, speciesName?: string): Promise<void> {
  if (!USE_MOCK_API) {
    if (id === undefined) await api.post(SIZES, input);
    else await api.put(`${SIZES}/${id}`, input);
    return;
  }
  await mockDelay();
  const symbol = readMock(UNITS_KEY, seedUnits).find((u) => u.code === input.unitCode)?.symbol ?? input.unitCode;
  const next = mockSave(readMock(SIZES_KEY, seedSizes), id, input, (newId, old) => ({
    ...input,
    id: newId,
    species: speciesName,
    volumeM3: volumeM3(input.thicknessMm, input.widthMm, input.lengthMm),
    unitSymbol: symbol,
    active: input.active ?? old?.active ?? true,
    version: 0,
  }));
  writeMock(SIZES_KEY, next);
}

export async function listReasonCodes(): Promise<ReasonCode[]> {
  if (!USE_MOCK_API) return api.get<ReasonCode[]>(REASONS);
  await mockDelay();
  return readMock(REASONS_KEY, seedReasons);
}

export async function saveReasonCode(input: ReasonCodeInput, id?: number): Promise<void> {
  if (!USE_MOCK_API) {
    if (id === undefined) await api.post(REASONS, input);
    else await api.put(`${REASONS}/${id}`, input);
    return;
  }
  await mockDelay();
  const next = mockSave(readMock(REASONS_KEY, seedReasons), id, input, (newId, old) => ({
    ...input,
    id: newId,
    usedThisYear: old?.usedThisYear,
    active: input.active ?? old?.active ?? true,
    version: 0,
  }));
  writeMock(REASONS_KEY, next);
}
