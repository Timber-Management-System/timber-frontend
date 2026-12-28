/** Pure list sums for FR-57 storage locations. */
import type { StorageLocation } from '../types/locations.types';

export interface LocationDto {
  id: number;
  code: string;
  name?: string;
  type?: string;
  parentId?: number;
  capacityM3?: number;
  active: boolean;
  version: number;
}

export interface LocationStockDto {
  id: number;
  totalOnHandM3: number;
}

/** The list rows: stock totals only cover active locations (an inactive one can hold none). */
export function toLocations(rows: LocationDto[], stock: LocationStockDto[]): StorageLocation[] {
  const held = new Map(stock.map((s) => [s.id, Number(s.totalOnHandM3)]));
  return rows
    .map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name ?? row.code,
      type: row.type ?? '',
      parentId: row.parentId ?? null,
      capacityM3: row.capacityM3 ?? null,
      inUseM3: held.get(row.id) ?? 0,
      active: row.active,
      version: row.version,
    }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

/** The location and everything inside it: none of these can become its parent. */
export function withDescendants(all: StorageLocation[], id: number): Set<number> {
  const found = new Set([id]);
  for (let added = true; added;) {
    added = false;
    for (const l of all) {
      if (l.parentId !== null && found.has(l.parentId) && !found.has(l.id)) {
        found.add(l.id);
        added = true;
      }
    }
  }
  return found;
}
