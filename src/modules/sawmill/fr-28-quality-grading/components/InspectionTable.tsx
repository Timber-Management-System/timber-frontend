import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import type { InspectionRecord } from '../types';
import { formatDate, formatQuantity, formatVolume, getInspectorLabel } from '../utils/inspection-helpers';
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
  'Inspection ID',
  'Batch ID',
  'Timber',
  'Quantity',
  'Volume',
  'Grade',
  'Inspector',
  'Inspection Date',
  'Status',
  'Actions',
] as const;
const NUMERIC_COLUMNS = new Set<string>(['Quantity', 'Volume']);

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
  return (
    <div className={styles.tableScroll} role="region" aria-label="Inspection records" tabIndex={0}>
      <table className={styles.table}>
        <caption className={styles.srOnly}>Quality inspection records</caption>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className={NUMERIC_COLUMNS.has(column) ? styles.numeric : undefined}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && (
            <EmptyRow>
              <span role="status">Loading inspection records…</span>
            </EmptyRow>
          )}

          {!loading && loadError && (
            <EmptyRow>
              <div role="alert" className={styles.emptyState}>
                <Icon name="warning" size={22} />
                <p className={styles.emptyTitle}>The inspection records could not be loaded.</p>
                <Button variant="secondary" size="sm" onClick={onRetry}>
                  Try again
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
                    ? 'No inspections match your search or filters.'
                    : 'There are no inspection records yet.'}
                </p>
                {hasActiveFilters && (
                  <>
                    <p className={styles.emptyText}>Try a different search term, or clear the filters.</p>
                    <Button variant="secondary" size="sm" onClick={onResetFilters}>
                      Reset filters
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
                  <span className={styles.timberName}>{record.timber.species || '—'}</span>
                  <span className={styles.timberType}>{record.timber.timberType || '—'}</span>
                </td>
                <td className={styles.numeric}>
                  {record.timber.quantity > 0 ? formatQuantity(record.timber.quantity) : '—'}
                </td>
                <td className={styles.numeric}>
                  {record.timber.volume > 0 ? formatVolume(record.timber.volume) : '—'}
                </td>
                <td>
                  <GradeBadge grade={record.grade} />
                </td>
                <td className={record.information.inspector ? undefined : styles.mutedText}>
                  {getInspectorLabel(record.information.inspector)}
                </td>
                <td className={styles.nowrap}>{formatDate(record.information.inspectionDate)}</td>
                <td>
                  <StatusBadge status={record.status} />
                </td>
                <td>
                  <div className={styles.rowActions}>
                    <button
                      type="button"
                      className={styles.iconButton}
                      onClick={() => onView(record.id)}
                      aria-label={`View inspection ${record.id}`}
                    >
                      <Glyph name="eye" size={15} />
                    </button>
                    {record.status === 'PENDING' ? (
                      <Button size="sm" onClick={() => onInspect(record.id)} aria-label={`Inspect ${record.id}`}>
                        Inspect
                      </Button>
                    ) : (
                      <button
                        type="button"
                        className={styles.iconButton}
                        onClick={() => onEdit(record.id)}
                        aria-label={`${record.status === 'DRAFT' ? 'Continue draft' : 'Edit inspection'} ${record.id}`}
                      >
                        <Glyph name="pencil" size={15} />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
