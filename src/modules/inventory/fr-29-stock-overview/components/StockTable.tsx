import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type { StockRecord } from '../types';
import {
  formatQuantity,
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
  const t = useT();
  return (
    <DataTable caption={t('stockOverview.table.caption')} minWidth={1040}>
        <thead>
          <tr>
            <th scope="col">{t('stockOverview.table.itemCode')}</th>
            <th scope="col">{t('stockOverview.table.type')}</th>
            <th scope="col">{t('stockOverview.table.speciesGrade')}</th>
            <th scope="col">{t('stockOverview.table.size')}</th>
            <th scope="col">{t('stockOverview.table.location')}</th>
            <th scope="col" className={tableStyles.num}>
              {t('stockOverview.table.quantity')}
            </th>
            <th scope="col" className={tableStyles.num}>
              {t('stockOverview.table.volume')}
            </th>
            <th scope="col" className={tableStyles.num}>
              {t('stockOverview.table.available')}
            </th>
            <th scope="col" className={tableStyles.num}>
              {t('stockOverview.table.reserved')}
            </th>
            <th scope="col">{t('stockOverview.table.status')}</th>
            <th scope="col" className={tableStyles.actions}>
              <span className="sr-only">{t('stockOverview.table.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {records.length === 0 ? (
            <tr>
              <td colSpan={COLUMN_COUNT} className={styles.empty}>
                <p className={styles.emptyTitle}>{t('stockOverview.table.empty')}</p>
                <p className={styles.emptyText}>{t('stockOverview.table.emptyHint')}</p>
                {hasActiveFilters && (
                  <Button variant="secondary" size="sm" onClick={onReset}>
                    {t('stockOverview.table.resetFilters')}
                  </Button>
                )}
              </td>
            </tr>
          ) : (
            records.map((record) => (
              <tr key={record.id}>
                <td className={tableStyles.mono}>{record.itemCode}</td>
                <td>{t(`stockOverview.type.${record.type}`)}</td>
                <td>
                  <span className={styles.species}>{record.species}</span>
                  <span className={styles.grade}>{t(`stockOverview.grade.${record.grade}`)}</span>
                </td>
                <td>{record.size}</td>
                <td>{locationName.get(record.locationId) ?? '-'}</td>
                <td className={tableStyles.num}>{record.quantity ? formatQuantity(record.quantity) : '-'}</td>
                <td className={tableStyles.num}>{formatVolumeNumber(record.volume)} m³</td>
                <td className={`${tableStyles.num} ${styles.strong}`}>
                  {formatVolumeNumber(getAvailableVolume(record))} m³
                </td>
                <td className={tableStyles.num}>{formatVolumeNumber(getReservedVolume(record))} m³</td>
                <td>
                  <StockStatusBadge status={record.status} />
                </td>
                <td className={tableStyles.actions}>
                  <Button
                    variant="ghost"
                    size="sm"
                    iconOnly
                    aria-label={t('stockOverview.table.viewDetailsAria', { itemCode: record.itemCode })}
                    onClick={() => onView(record.id)}
                  >
                    <StockIcon name="eye" />
                  </Button>
                </td>
              </tr>
            ))
          )}
        </tbody>
    </DataTable>
  );
}
