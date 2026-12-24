import type { BadgeTone } from '@/shared/components/ui/Badge';

export type ItemType = 'raw_log' | 'wip' | 'finished';
export type Tone = BadgeTone;

/** Timber held back for a sales order (the order itself is built in FR-36). */
export interface Reservation {
  reference: string; // SO-118 … (may be empty)
  id?: number; // backend hold
  qtyM3: number;
}

/** One stock line (FR-30): species + grade + size + storage location. Quantities are in m³ (BR-14). */
export interface StockItem {
  id: string;
  code: string; // LOG-001, FT-0101 …
  type: ItemType;
  species: string;
  grade: string | null; // logs have no grade
  size: string; // "5.0 m" for logs, "50×150×3000" for sawn timber
  location: string;
  onHandM3: number;
  reservedM3: number; // total of `reservations`
  reservations: Reservation[];
  lowStockM3: number; // alert level (FR-32)
}

/** Form values for adding or editing a stock line (log, work-in-progress or finished timber). */
export interface NewStockInput {
  type: ItemType;
  code: string; // optional when adding: blank = next free code. Ignored when editing.
  species: string;
  grade: string; // finished timber only
  size: string; // finished timber only, e.g. 50×150×3000
  lengthM: number; // raw logs only
  location: string;
  qtyM3: number;
  lowStockM3: number; // finished timber only
}
