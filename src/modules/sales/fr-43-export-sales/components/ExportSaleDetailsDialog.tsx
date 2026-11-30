'use client';

/**
 * FR-43 Export Sales - view / review popup.
 * Shows the export order read-only; for pending orders the reviewer can Edit,
 * Reject/Cancel, or Approve export documents (BR-12) directly from here.
 */
import type { ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportSaleItem } from '../types/export-sales.types';

import styles from './ExportSalesPage.module.css';
import {
  DOC_STATUS_TONE,
  ORDER_STATUS_TONE,
  docStatusKey,
  isDecidable,
  isEditable,
  orderStatusKey,
} from './status';

function formatLkr(value: number): string {
  return `LKR ${value.toLocaleString('en-LK')}`;
}

export function ExportSaleDetailsDialog({
  item,
  onClose,
  onEdit,
  onApprove,
  onReject,
}: {
  item: ExportSaleItem;
  onClose: () => void;
  onEdit?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const decidable = isDecidable(item.orderStatus);
  const editable = isEditable(item.orderStatus);
  const blockedByBr12 = item.documentStatus !== 'APPROVED' && item.orderStatus !== 'CANCELLED';

  const rows: [string, ReactNode][] = [
    [
      t('exportSales.field.reference'),
      <span key="ref" className={styles.mono}>
        {item.reference}
      </span>,
    ],
    [t('exportSales.field.orderDate'), item.orderDate ? formatDate(item.orderDate, locale) : '—'],
    [
      t('exportSales.field.dispatchDate'),
      item.dispatchDate ? formatDate(item.dispatchDate, locale) : '—',
    ],
    [t('exportSales.field.customerName'), item.customerName],
    [t('exportSales.field.destinationCountry'), item.destinationCountry || '—'],
    [
      t('exportSales.field.volumeM3'),
      item.volumeM3 !== undefined ? `${item.volumeM3.toFixed(2)} m³` : '—',
    ],
    [
      t('exportSales.field.totalValueLkr'),
      item.totalValueLkr !== undefined ? formatLkr(item.totalValueLkr) : '—',
    ],
    [
      t('exportSales.field.orderStatus'),
      <Badge key="orderStatus" tone={ORDER_STATUS_TONE[item.orderStatus]}>
        {t(orderStatusKey(item.orderStatus))}
      </Badge>,
    ],
    [
      t('exportSales.field.documentStatus'),
      <Badge key="docStatus" tone={DOC_STATUS_TONE[item.documentStatus]}>
        {t(docStatusKey(item.documentStatus))}
      </Badge>,
    ],
    [t('exportSales.field.updatedAt'), formatDate(item.updatedAt, locale)],
  ];

  if (item.note) rows.push([t('exportSales.field.note'), item.note]);
  if (item.decisionReason) rows.push([t('exportSales.field.decisionReason'), item.decisionReason]);

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('exportSales.viewTitle', { ref: item.reference })}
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
          {decidable && onReject && (
            <Button variant="danger" onClick={onReject}>
              {t('common.reject')}
            </Button>
          )}
          {decidable && onApprove && <Button onClick={onApprove}>{t('common.approve')}</Button>}
        </>
      }
    >
      <div className={styles.detailsBody}>
        {blockedByBr12 && <Callout tone="warn">{t('exportSales.br12DetailWarning')}</Callout>}
        <dl className={styles.details}>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Dialog>
  );
}