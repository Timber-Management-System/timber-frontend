import type { ItemType, NewStockInput, StockItem } from '../types';

const PREFIX: Record<ItemType, string> = { raw_log: 'LOG', finished: 'FT', wip: 'WIP' };

/** Next free code for a type: LOG-005, FT-0121, WIP-009 … (BR-03: IDs are unique). */
export function nextItemCode(items: StockItem[], type: ItemType): string {
  const p = PREFIX[type];
  const max = items.reduce(
    (a, i) => (i.code.startsWith(p + '-') ? Math.max(a, parseInt(i.code.slice(p.length + 1), 10) || 0) : a),
    0,
  );
  return `${p}-${String(max + 1).padStart(type === 'finished' ? 4 : 3, '0')}`;
}

/** Error keys are translated in copy.ts. */
export type AddStockErrorKey =
  | 'codeExists'
  | 'chooseSpecies'
  | 'chooseLocation'
  | 'qtyPositive'
  | 'lengthPositive'
  | 'chooseGrade'
  | 'sizeRequired'
  | 'notNegative';
export type AddStockErrors = Partial<Record<keyof NewStockInput, AddStockErrorKey>>;

export function validateNewStock(input: NewStockInput, items: StockItem[]): AddStockErrors {
  const e: AddStockErrors = {};
  const code = input.code.trim();
  if (code && items.some((i) => i.code.toLowerCase() === code.toLowerCase())) e.code = 'codeExists';
  if (!input.species.trim()) e.species = 'chooseSpecies';
  if (!input.location.trim()) e.location = 'chooseLocation';
  if (!(input.qtyM3 > 0)) e.qtyM3 = 'qtyPositive';
  if (input.type === 'raw_log' && !(input.lengthM > 0)) e.lengthM = 'lengthPositive';
  if (input.type === 'finished') {
    if (!input.grade) e.grade = 'chooseGrade';
    if (!input.size.trim()) e.size = 'sizeRequired';
    if (input.lowStockM3 < 0) e.lowStockM3 = 'notNegative';
  }
  return e;
}
