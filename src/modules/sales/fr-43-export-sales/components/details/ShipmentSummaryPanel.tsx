'use client';

/** FR-43 Export Sales - stacked 2-column shipment summary card inside the details popup. */
import type { ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportSaleItem } from '../../types/export-sales.types';
import styles from '../ExportSalesPage.module.css';
import { ORDER_STATUS_TONE, formatMoney, orderStatusKey } from '../status';

export function ShipmentSummaryPanel({ item }: { item: ExportSaleItem }) {
  const t = useT();
  const locale = useLocale();

  const shipmentRows: [string, string, ReactNode][] = [
    [
      'salesOrder',
      t('exportSales.field.salesOrder'),
      <span key="so" className={styles.mono}>
        {item.salesOrderRef}
      </span>,
    ],
    ['incoterm', t('exportSales.field.incoterm'), item.incoterm || '—'],
    ['currency', t('exportSales.field.currency'), item.currency],
    [
      'volume',
      t('exportSales.field.volume'),
      item.volumeM3 !== undefined
        ? `${item.volumeM3.toFixed(2)} m³ ${item.speciesGrade}`.trim()
        : item.speciesGrade || '—',
    ],
    [
      'contractValue',
      t('exportSales.field.contractValue'),
      item.totalValue !== undefined ? formatMoney(item.totalValue, item.currency) : '—',
    ],
    ['container', t('exportSales.field.container'), item.container || '—'],
    ['etd', t('exportSales.field.etd'), item.etd ? formatDate(item.etd, locale) : '—'],
    ['orderDate', t('exportSales.field.orderDate'), item.orderDate ? formatDate(item.orderDate, locale) : '—'],
    [
      'dispatchDate',
      t('exportSales.field.dispatchDate'),
      item.dispatchDate ? formatDate(item.dispatchDate, locale) : '—',
    ],
    [
      'orderStatus',
      t('exportSales.field.orderStatus'),
      <Badge key="orderStatus" tone={ORDER_STATUS_TONE[item.orderStatus]}>
        {t(orderStatusKey(item.orderStatus))}
      </Badge>,
    ],
    ['updatedAt', t('exportSales.field.updatedAt'), formatDate(item.updatedAt, locale)],
  ];

  if (item.note) shipmentRows.push(['note', t('exportSales.field.note'), item.note]);
  if (item.decisionReason) {
    shipmentRows.push(['decisionReason', t('exportSales.field.decisionReason'), item.decisionReason]);
  }
  if (item.dispatchNote) {
    shipmentRows.push(['dispatchNote', t('exportSales.field.dispatchNote'), item.dispatchNote]);
  }
  return (
    <section className={styles.panelCard} aria-labelledby="shipment-summary-heading">
      <h3 id="shipment-summary-heading" className={styles.panelHeading}>
        {t('exportSales.shipmentHeading')}
      </h3>

      <dl className={styles.shipmentGrid}>
        {shipmentRows.map(([key, label, value]) => (
          <div
            key={key}
            className={
              key === 'note' || key === 'decisionReason' || key === 'dispatchNote' ? styles.shipmentFullRow : undefined
            }
          >
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
