import type { StockItem } from '../types';
import { availableM3 } from '../utils';

export type ReserveErrorKey = 'qtyPositive' | 'exceedsAvailable';

/** Reserve only what is available (BR-05: stock can't be promised twice). */
export function validateReserve(qtyM3: number, item: StockItem): ReserveErrorKey | null {
  if (!(qtyM3 > 0)) return 'qtyPositive';
  if (qtyM3 > availableM3(item)) return 'exceedsAvailable';
  return null;
}
