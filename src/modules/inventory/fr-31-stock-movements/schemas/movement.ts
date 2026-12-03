import type { MovementInput, MovementType, StockLine, StockMovement, Violation } from '../types';
import { availableM3, fmt, round } from '../utils';

/** BR-07: adjustments and scrap need approval before they post. */
export const needsApproval = (t: MovementType) => t === 'adjust' || t === 'scrap';

/** Error keys are translated in copy.ts. */
export type MovementErrorKey =
  'chooseType' | 'chooseItem' | 'qtyPositive' | 'chooseDestination' | 'destinationDiffers' | 'reasonRequired';
export type MovementErrors = Partial<Record<keyof MovementInput, MovementErrorKey>>;

/** Field-level checks (nothing is recorded if these fail). */
export function validateMovement(input: Partial<MovementInput>, item?: StockLine): MovementErrors {
  const e: MovementErrors = {};
  if (!input.type) e.type = 'chooseType';
  if (!item) e.itemId = 'chooseItem';
  if (!input.qtyM3 || input.qtyM3 <= 0) e.qtyM3 = 'qtyPositive';
  if (input.type === 'transfer') {
    const to = input.toLocation?.trim();
    if (!to) e.toLocation = 'chooseDestination';
    else if (item && to.toLowerCase() === item.location.toLowerCase()) e.toLocation = 'destinationDiffers';
  }
  if (input.type && needsApproval(input.type) && !input.reason?.trim()) e.reason = 'reasonRequired';
  return e;
}

/** BR-05: stock can never go negative. Returns the reason when the movement would break it. */
export function stockViolation(
  input: Pick<MovementInput, 'type' | 'qtyM3' | 'direction'>,
  item: StockLine,
): Violation | null {
  const { type, qtyM3, direction } = input;
  const out = type === 'issue' || type === 'transfer';
  const physical = type === 'scrap' || (type === 'adjust' && direction === 'decrease');
  if (out && qtyM3 > availableM3(item))
    return { kind: 'available', availableM3: availableM3(item), reservedM3: item.reservedM3 };
  if (physical && qtyM3 > item.onHandM3) return { kind: 'onHand', onHandM3: item.onHandM3 };
  return null;
}

/** Human-readable BR-05 message. */
export function violationText(v: Violation): string {
  return v.kind === 'available'
    ? `Insufficient available stock: ${fmt(v.availableM3 ?? 0)} m³ available (${fmt(v.reservedM3 ?? 0)} m³ is reserved).`
    : `Not enough stock: only ${fmt(v.onHandM3 ?? 0)} m³ on hand.`;
}

/** Apply a posted movement to the stock lines. Pure: returns a new array. */
export function applyMovement(items: StockLine[], m: StockMovement): StockLine[] {
  const src = items.find((i) => i.id === m.itemId);
  if (!src) return items;
  const q = m.qtyM3;
  const upd = (id: string, d: number) =>
    items.map((i) => (i.id === id ? { ...i, onHandM3: round(i.onHandM3 + d) } : i));

  switch (m.type) {
    case 'receive':
      return upd(src.id, q);
    case 'issue':
    case 'scrap':
      return upd(src.id, -q);
    case 'adjust':
      return upd(src.id, m.direction === 'decrease' ? -q : q);
    case 'transfer': {
      const dest = m.toLocation!;
      const twin = items.find(
        (i) =>
          i.id !== src.id &&
          i.species === src.species &&
          i.grade === src.grade &&
          i.size === src.size &&
          i.location === dest,
      );
      if (twin) return upd(src.id, -q).map((i) => (i.id === twin.id ? { ...i, onHandM3: round(i.onHandM3 + q) } : i));
      if (q === src.onHandM3) return items.map((i) => (i.id === src.id ? { ...i, location: dest } : i)); // whole line moves
      const n = items.filter((i) => i.code.startsWith(src.code)).length;
      return [
        ...upd(src.id, -q),
        { ...src, id: `${src.id}-T${n}`, code: `${src.code}-T${n}`, location: dest, onHandM3: q, reservedM3: 0 },
      ];
    }
  }
}

export const nextMovementId = (list: StockMovement[]) => {
  const max = list.reduce((a, m) => Math.max(a, Number(m.id.split('-').pop()) || 0), 0);
  return `MV-2026-${String(max + 1).padStart(3, '0')}`;
};
