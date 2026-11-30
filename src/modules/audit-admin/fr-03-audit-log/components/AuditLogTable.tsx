'use client';

import { Button } from '@/shared/components/ui/Button';
import { useLocale, useT, useTranslateOr } from '@/web-requirements/wr-08-multi-language';
import type { AuditEntry } from '../types/auditLog';
import { ActionBadge } from './ActionBadge';
import styles from './AuditLogTable.module.css';
import { formatDateTime } from './formatDateTime';

const HEADERS = ['timestamp', 'user', 'role', 'module', 'action', 'record', 'summary'] as const;
const SKELETON_ROWS = 8;

interface AuditLogTableProps {
  items: AuditEntry[] | null;
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
  onView: (entry: AuditEntry) => void;
}

export function AuditLogTable({ items, isLoading, hasError, onRetry, onView }: AuditLogTableProps) {
  const t = useT();
  const tOr = useTranslateOr();
  const locale = useLocale();

  if (hasError) {
    return (
      <div className={styles.card}>
        <div className={styles.state} role="alert">
          <p className={styles.stateTitle}>{t('auditLog.table.loadError')}</p>
          <p>{t('auditLog.table.loadErrorText')}</p>
          <Button variant="secondary" onClick={onRetry}>
            {t('auditLog.table.retry')}
          </Button>
        </div>
      </div>
    );
  }

  if (items?.length === 0) {
    return (
      <div className={styles.card}>
        <div className={styles.state}>
          <p className={styles.stateTitle}>{t('auditLog.table.empty')}</p>
          <p>{t('auditLog.table.emptyText')}</p>
        </div>
      </div>
    );
  }

  const isRefreshing = isLoading && items !== null;

  return (
    <div className={`${styles.card} ${isRefreshing ? styles.refreshing : ''}`} aria-busy={isLoading}>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <caption className={styles.srOnly}>{t('auditLog.table.caption')}</caption>
          <thead>
            <tr>
              {HEADERS.map((header) => (
                <th key={header} scope="col">
                  {t(`auditLog.table.col.${header}`)}
                </th>
              ))}
              <th scope="col">
                <span className={styles.srOnly}>{t('auditLog.table.details')}</span>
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
                    <td className={styles.nowrap}>{formatDateTime(entry.createdAt, locale)}</td>
                    <td className={styles.nowrap}>{entry.userName}</td>
                    <td className={`${styles.nowrap} ${styles.muted}`}>{entry.userRole}</td>
                    <td>{tOr(`auditLog.modules.${entry.module}`, entry.module)}</td>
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
                        aria-label={t('auditLog.table.viewAria', { id: entry.id })}
                      >
                        {t('common.view')}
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
