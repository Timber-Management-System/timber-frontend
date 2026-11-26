'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { buildAuditParams } from '../schemas/auditLogParams';
import type { AuditEntry } from '../types/auditLog';
import { ActionBadge } from './ActionBadge';
import styles from './AuditEntryDrawer.module.css';
import { formatDateTime } from './formatDateTime';

interface AuditEntryDrawerProps {
  entry: AuditEntry | null;
  onClose: () => void;
}

const show = (value: string | null) => value ?? '—';

export function AuditEntryDrawer({ entry, onClose }: AuditEntryDrawerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (entry && !dialog.open) dialog.showModal();
    if (!entry && dialog.open) dialog.close();
  }, [entry]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.drawer}
      aria-labelledby="audit-entry-title"
      onClose={onClose} 
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {entry && (
        <div className={styles.panel}>
          <header className={styles.header}>
            <div>
              <h2 id="audit-entry-title" className={styles.title}>
                Audit entry
              </h2>
              <p className={`${styles.muted} tabular-id`}>AUD-{String(entry.id).padStart(6, '0')}</p>
            </div>
            <Button iconOnly variant="ghost" aria-label="Close" onClick={onClose}>
              ×
            </Button>
          </header>

          <div className={styles.body}>
            <dl className={styles.details}>
              <dt>Timestamp</dt>
              <dd>{formatDateTime(entry.createdAt)}</dd>
              <dt>User</dt>
              <dd>
                {entry.userName} <span className={styles.muted}>({entry.userRole})</span>
              </dd>
              <dt>IP address</dt>
              <dd className="tabular-id">{show(entry.ipAddress)}</dd>
              <dt>Module</dt>
              <dd>{entry.module}</dd>
              <dt>Action</dt>
              <dd>
                <ActionBadge action={entry.action} />
              </dd>
              <dt>Record</dt>
              <dd>
                {entry.recordId ? (
                  <>
                    {entry.recordType} <span className="tabular-id">{entry.recordId}</span>
                  </>
                ) : (
                  '—'
                )}
              </dd>
            </dl>

            <section>
              <h3 className={styles.heading}>Changes</h3>
              {entry.changes.length === 0 ? (
                <p className={styles.muted}>No field changes were recorded for this action.</p>
              ) : (
                <table className={styles.changes}>
                  <thead>
                    <tr>
                      <th scope="col">Field</th>
                      <th scope="col">Old value</th>
                      <th scope="col">New value</th>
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
                </table>
              )}
            </section>

            {entry.reason && (
              <section>
                <h3 className={styles.heading}>Reason / note</h3>
                <p className={styles.reason}>{entry.reason}</p>
              </section>
            )}

            {entry.recordId && (
              <Link
                href={`?${buildAuditParams({ recordId: entry.recordId }, 1)}`}
                className={buttonClassName({ variant: 'ghost', className: styles.history })}
                onClick={onClose}
              >
                View all changes to {entry.recordId} →
              </Link>
            )}
          </div>

          <footer className={`${styles.footer} ${styles.muted}`}>
            This entry is immutable. It cannot be edited or deleted.
          </footer>
        </div>
      )}
    </dialog>
  );
}