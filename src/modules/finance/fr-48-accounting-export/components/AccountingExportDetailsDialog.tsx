'use client';

/**
 * TEMPLATE – view / review popup. Shows the record read-only; for a pending record the
 * reviewer can Edit, Reject or Approve straight from here. Leave a callback out to hide
 * that button (pass them only when the role has the permission).
 */
import type { ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { AccountingExportItem } from '../types/accounting-export.types';

import styles from './AccountingExportPage.module.css';
import { STATUS_TONE, isEditable, statusKey } from './status';

export function AccountingExportDetailsDialog({
  item,
  onClose,
  onEdit,
  onApprove,
  onReject,
}: {
  item: AccountingExportItem;
  onClose: () => void;
  onEdit?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const pending = item.status === 'PENDING';
  const editable = isEditable(item.status);

  const rows: [string, ReactNode][] = [
    [
      t('accounting-export.field.reference'),
      <span key="ref" className={styles.mono}>
        {item.reference}
      </span>,
    ],
    [t('accounting-export.field.date'), item.date ? formatDate(item.date, locale) : '—'],
    [t('accounting-export.field.name'), item.name],
    [t('accounting-export.field.site'), item.site || '—'],
    [t('accounting-export.field.quantity'), item.quantity ?? '—'],
    [
      t('accounting-export.field.status'),
      <Badge key="status" tone={STATUS_TONE[item.status]}>
        {t(statusKey(item.status))}
      </Badge>,
    ],
    [t('accounting-export.field.updatedAt'), formatDate(item.updatedAt, locale)],
  ];
  if (item.note) rows.push([t('accounting-export.field.note'), item.note]);
  if (item.decisionReason) rows.push([t('accounting-export.field.decisionReason'), item.decisionReason]);

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('accounting-export.viewTitle', { ref: item.reference })}
      closeLabel={t('common.close')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
          {editable && onEdit && (
            <Button variant="secondary" onClick={onEdit}>
              {t('common.edit')}
            </Button>
          )}
          {pending && onReject && (
            <Button variant="danger" onClick={onReject}>
              {t('common.reject')}
            </Button>
          )}
          {pending && onApprove && <Button onClick={onApprove}>{t('common.approve')}</Button>}
        </>
      }
    >
      <dl className={styles.details}>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
