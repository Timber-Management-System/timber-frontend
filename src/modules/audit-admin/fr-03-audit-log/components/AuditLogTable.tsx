import { Button } from '@/shared/components/ui/Button';
import type { AuditEntry } from '../types/auditLog';
import { ActionBadge } from './ActionBadge';
import styles from './AuditLogTable.module.css';
import { formatDateTime } from './formatDateTime';

const HEADERS = ['Timestamp', 'User', 'Role', 'Module', 'Action', 'Record', 'Summary'];
const SKELETON_ROWS = 8;

interface AuditLogTableProps {
  items: AuditEntry[] | null;
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
  onView: (entry: AuditEntry) => void;
}

export function AuditLogTable({ items, isLoading, hasError, onRetry, onView }: AuditLogTableProps) {
  if (hasError) {
    return (
      <div className={styles.card}>
        <div className={styles.state} role="alert">
          <p className={styles.stateTitle}>Couldn’t load audit entries</p>
          <p>Check your connection and try again.</p>
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (items?.length === 0) {
    return (
      <div className={styles.card}>
        <div className={styles.state}>
          <p className={styles.stateTitle}>No entries found</p>
          <p>Try changing or clearing the filters.</p>
        </div>
      </div>
    );
  }

  const isRefreshing = isLoading && items !== null;

  return (
    <div className={`${styles.card} ${isRefreshing ? styles.refreshing : ''}`} aria-busy={isLoading}>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <caption className={styles.srOnly}>Audit log entries</caption>
          <thead>
            <tr>
              {HEADERS.map((header) => (
                <th key={header} scope="col">
                  {header}
                </th>
              ))}
              <th scope="col">
                <span className={styles.srOnly}>Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items === null
              ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                  <tr key={row}>
                    {Array.from({ length: HEADERS.length + 1 }, (_, cell) => (
                      <td key={cell}>
                        <div className={styles.skeleton} />
                      </td>
                    ))}
                  </tr>
                ))
              : items.map((entry) => (
                  <tr key={entry.id}>
                    <td className={styles.nowrap}>{formatDateTime(entry.createdAt)}</td>
                    <td className={styles.nowrap}>{entry.userName}</td>
                    <td className={`${styles.nowrap} ${styles.muted}`}>{entry.userRole}</td>
                    <td>{entry.module}</td>
                    <td>
                      <ActionBadge action={entry.action} />
                    </td>
                    <td className={styles.nowrap}>
                      {entry.recordId ? <span className="tabular-id">{entry.recordId}</span> : '—'}
                    </td>
                    <td className={styles.summary}>{entry.summary}</td>
                    <td>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onView(entry)}
                        aria-label={`View details of entry ${entry.id}`}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}