import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { useText } from '../hooks/useText';
import { BACKUP_TYPES, type BackupPage, type BackupRecord, type BackupType } from '../types/backupConfig';
import { StatusBadge, TypeBadge } from './BackupBadge';
import styles from './BackupHistory.module.css';
import { formatBytes, formatDateTime } from './format';

const COLUMNS = ['id', 'created', 'type', 'size', 'status', 'createdBy', 'actions'] as const;
const SKELETON_ROWS = 8;
const P = 'backupConfig.backups.history.'; 

interface BackupHistoryProps {
  data: BackupPage | null;
  isLoading: boolean;
  hasError: boolean;
  type?: BackupType;
  page: number;
  totalPages: number;
  downloadUrl: (id: number) => string;
  onTypeChange: (type?: BackupType) => void;
  onPageChange: (page: number) => void;
  onRetry: () => void;
  onRestore?: (backup: BackupRecord) => void;
}

export function BackupHistory({
  data,
  isLoading,
  hasError,
  type,
  page,
  totalPages,
  downloadUrl,
  onTypeChange,
  onPageChange,
  onRetry,
  onRestore,
}: BackupHistoryProps) {
  const t = useText();
  const items = data?.items ?? null;
  const isRefreshing = isLoading && items !== null;
  const from = data ? (page - 1) * data.pageSize + 1 : 0;
  const to = data ? Math.min(page * data.pageSize, data.totalItems) : 0;

  return (
    <section className={styles.card} aria-busy={isLoading}>
      <header className={styles.head}>
        <h2 className={styles.title}>{t(`${P}title`)}</h2>
        <select
          className={styles.select}
          aria-label={t(`${P}filter`)}
          value={type ?? ''}
          onChange={(event) => onTypeChange(event.target.value ? (event.target.value as BackupType) : undefined)}
        >
          <option value="">{t(`${P}allTypes`)}</option>
          {BACKUP_TYPES.map((value) => (
            <option key={value} value={value}>
              {t(`backupConfig.backups.type.${value}`)}
            </option>
          ))}
        </select>
      </header>

      {hasError ? (
        <div className={styles.state} role="alert">
          <p className={styles.stateTitle}>{t(`${P}loadError`)}</p>
          <p>{t(`${P}loadErrorText`)}</p>
          <Button variant="secondary" onClick={onRetry}>
            {t(`${P}retry`)}
          </Button>
        </div>
      ) : items?.length === 0 ? (
        <div className={styles.state}>
          <p className={styles.stateTitle}>{t(`${P}empty`)}</p>
          <p>{t(`${P}emptyText`)}</p>
        </div>
      ) : (
        <div className={isRefreshing ? styles.refreshing : undefined}>
          <DataTable caption={t(`${P}caption`)} minWidth={900} pageSize={false}>
            <thead>
              <tr>
                {COLUMNS.map((column) => (
                  <th key={column} scope="col" className={column === 'actions' ? tableStyles.actions : undefined}>
                    {t(`${P}col.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items === null
                ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                    <tr key={row}>
                      {COLUMNS.map((column) => (
                        <td key={column}>
                          <div className={styles.skeleton} />
                        </td>
                      ))}
                    </tr>
                  ))
                : items.map((backup) => {
                    const usable = backup.status === 'SUCCESS';

                    return (
                      <tr key={backup.id}>
                        <td className={tableStyles.mono}>{backup.code}</td>
                        <td className={styles.nowrap}>{formatDateTime(backup.createdAt)}</td>
                        <td>
                          <TypeBadge type={backup.type} />
                        </td>
                        <td className={styles.nowrap}>{backup.sizeBytes === null ? '—' : formatBytes(backup.sizeBytes)}</td>
                        <td>
                          <StatusBadge status={backup.status} />
                        </td>
                        <td className={styles.muted}>{backup.createdBy ?? t(`${P}system`)}</td>
                        <td className={tableStyles.actions}>
                          <div className={styles.actions}>
                            {usable ? (
                              <a
                                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                                href={downloadUrl(backup.id)}
                                download={backup.code}
                                aria-label={t(`${P}downloadAria`, { code: backup.code })}
                              >
                                {t(`${P}download`)}
                              </a>
                            ) : (
                              <Button variant="secondary" size="sm" disabled title={t(`${P}failedHint`)}>
                                {t(`${P}download`)}
                              </Button>
                            )}
                            {onRestore && (
                              <Button
                                variant="secondary"
                                size="sm"
                                disabled={!usable}
                                title={usable ? undefined : t(`${P}failedHint`)}
                                aria-label={t(`${P}restoreAria`, { code: backup.code })}
                                onClick={() => onRestore(backup)}
                              >
                                {t(`${P}restore`)}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
            </tbody>
          </DataTable>
        </div>
      )}

      {data && data.totalItems > 0 && !hasError && (
        <nav className={styles.pagination} aria-label={t('backupConfig.backups.pagination.label')}>
          <p>{t('backupConfig.backups.pagination.showing', { from, to, total: data.totalItems })}</p>
          <div className={styles.pager}>
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              {t('common.prev')}
            </Button>
            <span>{t('backupConfig.backups.pagination.page', { page, pages: totalPages })}</span>
            <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
              {t('common.next')}
            </Button>
          </div>
        </nav>
      )}
    </section>
  );
}