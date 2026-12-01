import type { BadgeTone } from '@/shared/components/ui/Badge';
import type { StockTakeStatus } from '../types/stockTake.types';

export const STOCK_TAKE_STATUS_TONE: Record<StockTakeStatus, BadgeTone> = {
  LOW_STOCK: 'warn',
  VARIANCE: 'crit',
  MATCHED: 'ok',
  PENDING_APPROVAL: 'neutral',
};
