import type { BadgeTone } from '@/shared/components/ui/Badge';

export type MovementType = 'receive' | 'transfer' | 'issue' | 'adjust' | 'scrap';
export type MovementStatus = 'posted' | 'pending' | 'blocked' | 'rejected';
export type Tone = BadgeTone;

/** The stock line a movement acts on (comes from the inventory API once it exists). Quantities in m³ (BR-14). */
export interface StockLine {
  id: string;
  code: string;
  species: string;
  grade: string | null;
  size: string;
  location: string;
  onHandM3: number;
  reservedM3: number;
}

/** Why BR-05 (no negative stock) stopped a movement. */
export interface Violation {
  kind: 'available' | 'onHand';
  availableM3?: number;
  reservedM3?: number;
  onHandM3?: number;
}

/** One entry in the stock ledger (FR-31). Never edited or deleted (BR-09). */
export interface StockMovement {
  id: string;
  type: MovementType;
  itemId: string;
  itemCode: string;
  fromLocation: string | null;
  toLocation: string | null;
  qtyM3: number; // always positive
  direction?: 'increase' | 'decrease'; // adjust only
  user: string;
  at: string; // ISO date-time
  reason: string;
  reference: string; // SO-118, TRP-014 …
  status: MovementStatus;
  violation?: Violation; // set when status is 'blocked'
  rejected?: boolean; // set when status is 'rejected'
  adjustmentId?: number; // backend: the adjustment waiting for approval
  version?: number;
}

export interface MovementInput {
  type: MovementType;
  itemId: string;
  qtyM3: number;
  direction?: 'increase' | 'decrease';
  toLocation?: string;
  reason: string;
  reference: string;
}
