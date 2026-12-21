import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type { InspectionRecord } from '../types';
import { formatDate, formatQuantity, formatVolume } from '../utils/inspection-helpers';
import { GradeBadge, StatusBadge } from './InspectionBadges';
import { Glyph } from './InspectionIcons';

import styles from '../styles/quality-grading.module.css';

interface InspectionTableProps {
  records: InspectionRecord[];
  loading: boolean;
  loadError: boolean;
  hasActiveFilters: boolean;
  onRetry: () => void;
  onResetFilters: () => void;
  onView: (id: string) => void;
  onEdit: (id: string) => void;
  onInspect: (id: string) => void;
}

const COLUMNS = [
  'inspectionId', 'batchId', 'timber', 'quantity', 'volume', 'grade', 'inspector', 'date', 'status', 'actions',
] as const;
const NUMERIC_COLUMNS = new Set<string>(['quantity', 'volume']);

function EmptyRow({ children }: { children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={COLUMNS.length} className={styles.emptyCell}>
        {children}
      </td>
    </tr>
  );
}

export function InspectionTable({
  records,
  loading,
  loadError,
  hasActiveFilters,
  onRetry,
  onResetFilters,
  onView,
  onEdit,
  onInspect,
}: InspectionTableProps) {
  const t = useT();
  return (
    <DataTable caption={t('qualityGrading.table.caption')} minWidth={960}>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className={NUMERIC_COLUMNS.has(column) ? tableStyles.num : undefined}>
                {t(`qualityGrading.col.${column}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && (
            <EmptyRow>
              <span role="status">{t('qualityGrading.table.loading')}</span>
            </EmptyRow>
          )}

          {!loading && loadError && (
            <EmptyRow>
              <div role="alert" className={styles.emptyState}>
                <Icon name="warning" size={22} />
                <p className={styles.emptyTitle}>{t('qualityGrading.table.loadError')}</p>
                <Button variant="secondary" size="sm" onClick={onRetry}>
                  {t('qualityGrading.table.retry')}
                </Button>
              </div>
            </EmptyRow>
          )}

          {!loading && !loadError && records.length === 0 && (
            <EmptyRow>
              <div className={styles.emptyState}>
                <Icon name="search" size={22} />
                <p className={styles.emptyTitle}>
                  {hasActiveFilters
                    ? t('qualityGrading.table.noMatch')
                    : t('qualityGrading.table.empty')}
                </p>
                {hasActiveFilters && (
                  <>
                    <p className={styles.emptyText}>{t('qualityGrading.table.noMatchHint')}</p>
                    <Button variant="secondary" size="sm" onClick={onResetFilters}>
                      {t('qualityGrading.table.resetFilters')}
                    </Button>
                  </>
                )}
              </div>
            </EmptyRow>
          )}

          {!loading &&
            !loadError &&
            records.map((record) => (
              <tr key={record.id}>
                <td className={styles.idCell}>{record.id}</td>
                <td className={styles.idCell}>{record.information.productionBatchId}</td>
                <td>
                  <span className={styles.timberName}>{record.timber.species || '-'}</span>
                  <span className={styles.timberType}>{record.timber.timberType || '-'}</span>
                </td>
                <td className={tableStyles.num}>
                  {record.timber.quantity > 0 ? formatQuantity(record.timber.quantity) : '-'}
                </td>
                <td className={tableStyles.num}>
                  {record.timber.volume > 0 ? formatVolume(record.timber.volume) : '-'}
                </td>
                <td>
                  <GradeBadge grade={record.grade} />
                </td>
                <td className={record.information.inspector ? undefined : styles.mutedText}>
                  {record.information.inspector || t('qualityGrading.table.unassigned')}
                </td>
                <td className={styles.nowrap}>{formatDate(record.information.inspectionDate)}</td>
                <td>
                  <StatusBadge status={record.status} />
                </td>
                <td className={tableStyles.actions}>
                  <div className={styles.rowActions}>
                    <button
                      type="button"
                      className={styles.iconButton}
                      onClick={() => onView(record.id)}
                      aria-label={t('qualityGrading.action.viewAria', { id: record.id })}
                    >
                      <Glyph name="eye" size={15} />
                    </button>
                    {record.status === 'PENDING' ? (
                      <Button size="sm" onClick={() => onInspect(record.id)} aria-label={t('qualityGrading.action.inspectAria', { id: record.id })}>
                        {t('qualityGrading.action.inspect')}
                      </Button>
                    ) : (
                      <button
                        type="button"
                        className={styles.iconButton}
                        onClick={() => onEdit(record.id)}
                        aria-label={record.status === 'DRAFT'
                          ? t('qualityGrading.action.continueDraftAria', { id: record.id })
                          : t('qualityGrading.action.editAria', { id: record.id })}
                      >
                        <Glyph name="pencil" size={15} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
        </tbody>
    </DataTable>
  );
}
