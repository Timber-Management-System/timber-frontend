'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { DataTable } from '@/shared/components/ui/DataTable';
import { useLocale, useT, useTranslateOr } from '@/web-requirements/wr-08-multi-language';
import { buildAuditParams } from '../schemas/auditLogParams';
import type { AuditEntry } from '../types/auditLog';
import { ActionBadge } from './ActionBadge';
import styles from './AuditEntryDrawer.module.css';
import { formatDateTime } from './formatDateTime';

interface AuditEntryDrawerProps {
  entry: AuditEntry | null;
  onClose: () => void;
}

const show = (value: string | null) => value ?? '-';

export function AuditEntryDrawer({ entry, onClose }: AuditEntryDrawerProps) {
  const t = useT();
  const tOr = useTranslateOr();
  const locale = useLocale();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (entry && !dialog.open) dialog.showModal();
    if (!entry && dialog.open) dialog.close();
  }, [entry]);

  return (
    <dialog ref={dialogRef} className={styles.drawer} aria-labelledby="audit-entry-title" onClose={onClose}>
      {entry && (
        <div className={styles.panel}>
          <header className={styles.header}>
            <div>
              <h2 id="audit-entry-title" className={styles.title}>
                {t('auditLog.drawer.title')}
              </h2>
              <p className={`${styles.muted} tabular-id`}>AUD-{String(entry.id).padStart(6, '0')}</p>
            </div>

            <Button
              iconOnly
              variant="ghost"
              className={styles.closeButton}
              aria-label={t('common.close')}
              onClick={onClose}
            >
              ✕
            </Button>
          </header>

          <div className={styles.body}>
            <dl className={styles.details}>
              <dt>{t('auditLog.table.col.timestamp')}</dt>
              <dd>{formatDateTime(entry.createdAt, locale)}</dd>

              <dt>{t('auditLog.table.col.user')}</dt>
              <dd>
                {entry.userName} <span className={styles.muted}>({entry.userRole})</span>
              </dd>

              <dt>{t('auditLog.drawer.ip')}</dt>
              <dd className="tabular-id">{show(entry.ipAddress)}</dd>

              <dt>{t('auditLog.table.col.module')}</dt>
              <dd>{tOr(`auditLog.modules.${entry.module}`, entry.module)}</dd>

              <dt>{t('auditLog.table.col.action')}</dt>
              <dd>
                <ActionBadge action={entry.action} />
              </dd>

              <dt>{t('auditLog.table.col.record')}</dt>
              <dd>
                {entry.recordId ? (
                  <>
                    {entry.recordType} <span className="tabular-id">{entry.recordId}</span>
                  </>
                ) : (
                  '-'
                )}
              </dd>
            </dl>

            <section>
              <h3 className={styles.heading}>{t('auditLog.drawer.changes')}</h3>

              {entry.changes.length === 0 ? (
                <p className={styles.muted}>{t('auditLog.drawer.noChanges')}</p>
              ) : (
                <DataTable caption={t('auditLog.drawer.changes')} minWidth={360} pageSize={false}>
                  <thead>
                    <tr>
                      <th scope="col">{t('auditLog.drawer.field')}</th>
                      <th scope="col">{t('auditLog.drawer.oldValue')}</th>
                      <th scope="col">{t('auditLog.drawer.newValue')}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {entry.changes.map((change) => (
                      <tr key={change.field}>
                        <td>{change.field}</td>
                        <td>{show(change.oldValue)}</td>
                        <td className={styles.newValue}>{show(change.newValue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              )}
            </section>

            {entry.reason && (
              <section>
                <h3 className={styles.heading}>{t('auditLog.drawer.reason')}</h3>
                <p className={styles.reason}>{entry.reason}</p>
              </section>
            )}

            {entry.recordId && (
              <Link
                href={`?${buildAuditParams({ recordId: entry.recordId }, 1)}`}
                className={buttonClassName({ variant: 'ghost', className: styles.history })}
                onClick={onClose}
              >
                {t('auditLog.drawer.viewAll', { id: entry.recordId })} →
              </Link>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
