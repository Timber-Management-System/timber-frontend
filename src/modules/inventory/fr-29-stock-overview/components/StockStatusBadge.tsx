import type { StockStatus } from '../types';
import { formatStockStatus } from '../utils/stock-helpers';

import styles from '../styles/stock-overview.module.css';

const TONE: Record<StockStatus, string> = {
  AVAILABLE: styles.statusAvailable,
  RESERVED: styles.statusReserved,
  PROCESSING: styles.statusProcessing,
  PENDING: styles.statusPending,
  LOW_STOCK: styles.statusLow,
};

/** Status pill. The text label always shows, so colour is never the only signal. */
export function StockStatusBadge({ status }: { status: StockStatus }) {
  return <span className={`${styles.badge} ${TONE[status]}`}>{formatStockStatus(status)}</span>;
}
