import { Button } from '@/shared/components/ui/Button';

import type { StockRecord } from '../types';
import {
  formatGrade,
  formatQuantity,
  formatStockType,
  formatVolumeNumber,
  getAvailableVolume,
  getReservedVolume,
} from '../utils/stock-helpers';

import { StockIcon } from './StockIcons';
import { StockStatusBadge } from './StockStatusBadge';
import styles from '../styles/stock-overview.module.css';

export interface StockTableProps {
  records: StockRecord[];
  locationName: Map<string, string>;
  hasActiveFilters: boolean;
  onView: (id: string) => void;
  onReset: () => void;
}

const COLUMN_COUNT = 11;

export function StockTable({ records, locationName, hasActiveFilters, onView, onReset }: StockTableProps) {
  return (
    <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Current stock table (scrollable)">
      <table className={styles.table}>
        <caption className={styles.srOnly}>Current stock across raw logs, work-in-progress and finished timber</caption>
        <thead>
          <tr>
            <th scope="col">Item Code</th>
            <th scope="col">Type</th>
            <th scope="col">Species / Grade</th>
            <th scope="col">Size</th>
            <th scope="col">Location</th>
            <th scope="col" className={styles.num}>
              Quantity
            </th>
            <th scope="col" className={styles.num}>
              Volume
            </th>
            <th scope="col" className={styles.num}>
              Available
            </th>
            <th scope="col" className={styles.num}>
              Reserved
            </th>
            <th scope="col">Status</th>
            <th scope="col">
              <span className={styles.srOnly}>Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {records.length === 0 ? (
            <tr>
              <td colSpan={COLUMN_COUNT} className={styles.empty}>
                <p className={styles.emptyTitle}>No stock records match</p>
                <p className={styles.emptyText}>Try a different search or clear the filters.</p>
                {hasActiveFilters && (
                  <Button variant="secondary" size="sm" onClick={onReset}>
                    Reset filters
                  </Button>
                )}
              </td>
            </tr>
          ) : (
            records.map((record) => (
              <tr key={record.id}>
                <td className={styles.code}>{record.itemCode}</td>
                <td>{formatStockType(record.type)}</td>
                <td>
                  <span className={styles.species}>{record.species}</span>
                  <span className={styles.grade}>{formatGrade(record.grade)}</span>
                </td>
                <td>{record.size}</td>
                <td>{locationName.get(record.locationId) ?? '—'}</td>
                <td className={styles.num}>{formatQuantity(record.quantity)}</td>
                <td className={styles.num}>{formatVolumeNumber(record.volume)} m³</td>
                <td className={`${styles.num} ${styles.strong}`}>
                  {formatVolumeNumber(getAvailableVolume(record))} m³
                </td>
                <td className={styles.num}>{formatVolumeNumber(getReservedVolume(record))} m³</td>
                <td>
                  <StockStatusBadge status={record.status} />
                </td>
                <td>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label={`View details for ${record.itemCode}`}
                    onClick={() => onView(record.id)}
                  >
                    <StockIcon name="eye" />
                  </Button>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
