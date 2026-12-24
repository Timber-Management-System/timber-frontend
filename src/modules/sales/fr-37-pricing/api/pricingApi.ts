/**
 * FR-37 data access. Endpoints: /sales/price-lists (create, update, submit, approve, retire) and /master-data/species.
 * Prices are per m³, the unit quotations and invoices use. A price is never deleted or changed once approved (BR-09):
 * it is retired, or replaced by a new row that is approved by a second person (BR-07).
 */
import { api } from '@/shared/lib/api-client';

import type { PriceItem, PriceStatus } from '../types/pricing';

const PRICES = '/sales/price-lists';

type PriceDto = {
  id: number;
  speciesId: number;
  grade: string | null;
  size: string | null;
  pricePerM3: number | string | null;
  maxDiscountPct: number | string | null;
  effectiveFrom: string | null;
  status: PriceStatus;
  version: number;
};

type SpeciesDto = { id: number; commonName?: string | null; name?: string | null; nameEn?: string | null };

export type PriceInput = {
  species: string;
  grade: string;
  size: string;
  price: number;
  discount: number;
  effectiveDate: string;
};

export type Species = { id: number; name: string };

export async function loadPrices(): Promise<{ items: PriceItem[]; species: Species[] }> {
  const [rows, speciesRows] = await Promise.all([
    api.list<PriceDto>(PRICES, { sort: 'id,asc' }),
    api.list<SpeciesDto>('/master-data/species', { sort: 'id,asc' }),
  ]);
  const species = speciesRows.map((s) => ({ id: s.id, name: s.commonName ?? s.nameEn ?? s.name ?? String(s.id) }));
  const names = new Map(species.map((s) => [s.id, s.name]));
  const items = rows
    .filter((row) => row.status !== 'RETIRED')
    .map((row) => ({
      id: row.id,
      species: names.get(row.speciesId) ?? String(row.speciesId),
      grade: row.grade ?? '',
      size: row.size ?? '',
      price: Number(row.pricePerM3 ?? 0),
      discount: Number(row.maxDiscountPct ?? 0),
      effectiveDate: row.effectiveFrom ?? '',
      status: row.status,
      version: row.version,
    }));
  return { items, species };
}

/** Saves a price. An approved or pending price is left as it is and a new draft is added instead. */
export async function savePrice(input: PriceInput, speciesId: number, current?: PriceItem): Promise<void> {
  const body = {
    speciesId,
    grade: input.grade,
    size: input.size,
    pricePerM3: input.price,
    maxDiscountPct: input.discount,
    effectiveFrom: input.effectiveDate,
  };
  if (current && (current.status === 'DRAFT' || current.status === 'REJECTED')) {
    await api.put(`${PRICES}/${current.id}`, { ...body, version: current.version });
  } else {
    await api.post(PRICES, body);
  }
}

export async function changePrice(item: PriceItem, action: 'submit' | 'approve' | 'retire'): Promise<void> {
  await api.post(`${PRICES}/${item.id}/${action}`, { version: item.version });
}
