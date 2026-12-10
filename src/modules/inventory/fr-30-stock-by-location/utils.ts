import type { ItemType, StockItem, Tone } from './types';

export const GRADES = ['A', 'B', 'C'];
export const ITEM_TYPES: ItemType[] = ['raw_log', 'wip', 'finished'];

/** Editing moves a line forward one stage: raw log → work-in-progress → finished timber. */
export const allowedStages = (t: ItemType): ItemType[] =>
  t === 'raw_log' ? ['raw_log', 'wip'] : t === 'wip' ? ['wip', 'finished'] : [t];

export const round = (n: number) => Math.round(n * 1000) / 1000;
export const availableM3 = (i: StockItem) => round(i.onHandM3 - i.reservedM3);
export const fmt = (n: number) => n.toFixed(2);

export type StockStatusKey = 'inProcess' | 'outOfStock' | 'reserved' | 'lowStock' | 'partReserved' | 'available';

export function stockStatus(i: StockItem): { key: StockStatusKey; tone: Tone } {
  if (i.type === 'wip') return { key: 'inProcess', tone: 'neutral' };
  if (i.onHandM3 <= 0) return { key: 'outOfStock', tone: 'crit' };
  if (availableM3(i) <= 0) return { key: 'reserved', tone: 'warn' };
  if (i.lowStockM3 > 0 && i.onHandM3 <= i.lowStockM3) return { key: 'lowStock', tone: 'crit' };
  if (i.reservedM3 > 0) return { key: 'partReserved', tone: 'warn' };
  return { key: 'available', tone: 'ok' };
}
