'use client';

/** FR-43 Export Sales - orders table card, mobile card list, and CSV / PDF export helpers. */
import { useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { PdfDocument } from '@/web-requirements/wr-07-printing';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportSaleItem } from '../../types/export-sales.types';
import styles from '../ExportSalesPage.module.css';
import { DOC_STATUS_TONE, ORDER_STATUS_TONE, docStatusKey, formatMoney, orderStatusKey } from '../status';
import { ExportSalesMobileList } from './ExportSalesMobileList';

function csvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

/** Downloads the currently filtered export orders as a formula-safe CSV file. */
export function downloadExportSalesCsv(items: ExportSaleItem[], t: ReturnType<typeof useT>): void {
  const header = [
    t('exportSales.field.reference'),
    t('exportSales.field.salesOrder'),
    t('exportSales.field.customerName'),
    t('exportSales.field.destinationCountry'),
    t('exportSales.field.incoterm'),
    t('exportSales.field.speciesGrade'),
    t('exportSales.field.container'),
    t('exportSales.field.volumeM3'),
    t('exportSales.field.currency'),
    t('exportSales.field.contractValue'),
    t('exportSales.field.orderStatus'),
    t('exportSales.field.documentStatus'),
    t('exportSales.field.etd'),
    t('exportSales.field.dispatchDate'),
  ];

  const rows = items.map((item) => [
    item.reference,
    item.salesOrderRef,
    item.customerName,
    item.destinationCountry,
    item.incoterm,
    item.speciesGrade,
    item.container,
    item.volumeM3 ?? '',
    item.currency,
    item.totalValue ?? '',
    t(orderStatusKey(item.orderStatus)),
    t(docStatusKey(item.documentStatus)),
    item.etd ?? '',
    item.dispatchDate ?? '',
  ]);

  const csv = [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'export-sales.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Downloads the currently filtered export orders as an A4 PDF (WR-07 PdfDocument), for sharing
 * or filing. Same rows as the CSV; the columns are the ones that fit a printed page.
 */
export async function downloadExportSalesPdf(
  items: ExportSaleItem[],
  t: ReturnType<typeof useT>,
  locale: string,
): Promise<void> {
  const today = companyToday();
  const title = t('exportSales.title');
  const pdf = new PdfDocument({ title, footer: `TimberTrack · ${title} · ${formatDate(today, locale)}` });
  pdf.heading(title, formatDate(today, locale), t('exportSales.pdf.subtitle', { count: items.length }));
  pdf.table(
    [
      { label: t('exportSales.field.reference'), width: 0.13 },
      { label: t('exportSales.field.customerName') },
      { label: t('exportSales.field.destinationCountry'), width: 0.11 },
      { label: t('exportSales.field.speciesGrade'), width: 0.13 },
      { label: t('exportSales.field.volumeM3'), width: 0.08, align: 'right' },
      { label: t('exportSales.field.contractValue'), width: 0.13, align: 'right' },
      { label: t('exportSales.field.orderStatus'), width: 0.11 },
      { label: t('exportSales.field.documentStatus'), width: 0.11 },
    ],
    items.map((item) => [
      item.reference,
      item.customerName,
      item.destinationCountry,
      item.speciesGrade,
      item.volumeM3 === null || item.volumeM3 === undefined ? '' : String(item.volumeM3),
      item.totalValue === null || item.totalValue === undefined ? '' : formatMoney(item.totalValue, item.currency),
      t(orderStatusKey(item.orderStatus)),
      t(docStatusKey(item.documentStatus)),
    ]),
  );
  await pdf.download(`export-sales-${today}`);
}

export function ExportSalesTable({
  items,
  loading,
  error,
  hasActiveFilters,
  onClearFilters,
  onView,
  actionsFor,
}: {
  items: ExportSaleItem[];
  loading: boolean;
  error: unknown;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
  onView: (itemId: string) => void;
  actionsFor: (item: ExportSaleItem) => RowMenuItem[];
}) {
  const t = useT();
  const locale = useLocale();
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const endIndex = Math.min(startIndex + PAGE_SIZE, items.length);
  const pageItems = items.slice(startIndex, endIndex);

  return (
    <div className={styles.card}>
      {loading && <p className={styles.muted}>{t('common.loading')}</p>}
      {Boolean(error) && (
        <div className={styles.emptyState}>
          <Callout tone="crit">{t('common.loadError')}</Callout>
        </div>
      )}
      {!loading && !error && items.length === 0 && (
        <div className={styles.emptyState}>
          <p className={styles.muted}>{t('common.noRecords')}</p>
          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={onClearFilters}>
              {t('exportSales.clearFilters')}
            </Button>
          )}
        </div>
      )}
      {!loading && !error && items.length > 0 && (
        <>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t('exportSales.field.reference')}</th>
                  <th scope="col">{t('exportSales.field.customerName')}</th>
                  <th scope="col">{t('exportSales.field.destinationCountry')}</th>
                  <th scope="col" className={styles.num}>
                    {t('exportSales.field.volumeM3')}
                  </th>
                  <th scope="col" className={styles.num}>
                    {t('exportSales.field.contractValue')}
                  </th>
                  <th scope="col">{t('exportSales.field.orderStatus')}</th>
                  <th scope="col">{t('exportSales.field.documentStatus')}</th>
                  <th scope="col">{t('exportSales.field.etd')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageItems.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <button type="button" className={styles.ref} onClick={() => onView(item.id)}>
                        {item.reference}
                      </button>
                      <span className={styles.subMono}>{item.salesOrderRef}</span>
                    </td>
                    <td>
                      <span className={styles.customerClamp} title={item.customerName}>
                        {item.customerName}
                      </span>
                      <span className={styles.subText}>
                        {[item.speciesGrade, item.container].filter(Boolean).join(' · ') || '—'}
                      </span>
                    </td>
                    <td>
                      <span className={styles.country}>
                        {item.destinationCountry ? (
                          <>
                            <Icon name="arrowUpRight" size={14} />
                            {item.destinationCountry}
                          </>
                        ) : (
                          '—'
                        )}
                      </span>
                      <span className={`${styles.subMono} ${styles.nowrap}`}>{item.incoterm || '—'}</span>
                    </td>
                    <td className={styles.num}>{item.volumeM3 !== undefined ? item.volumeM3.toFixed(2) : '—'}</td>
                    <td className={styles.num}>
                      {item.totalValue !== undefined ? formatMoney(item.totalValue, item.currency) : '—'}
                    </td>
                    <td>
                      <Badge tone={ORDER_STATUS_TONE[item.orderStatus]}>{t(orderStatusKey(item.orderStatus))}</Badge>
                    </td>
                    <td>
                      <Badge tone={DOC_STATUS_TONE[item.documentStatus]}>{t(docStatusKey(item.documentStatus))}</Badge>
                    </td>
                    <td className={styles.dateCell}>{item.etd ? formatDate(item.etd, locale) : '—'}</td>
                    <td className={styles.actions}>
                      <RowMenu label={t('common.moreActions', { name: item.reference })} items={actionsFor(item)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ExportSalesMobileList items={pageItems} onView={onView} actionsFor={actionsFor} />

          {totalPages > 1 && (
            <div className={styles.pagination} aria-label={t('exportSales.paginationAria')}>
              <span className={styles.paginationInfo}>
                {t('exportSales.paginationShowing', {
                  from: startIndex + 1,
                  to: endIndex,
                  total: items.length,
                })}
              </span>
              <div className={styles.paginationControls}>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage <= 1}
                >
                  {t('exportSales.paginationPrev')}
                </Button>
                <span className={styles.paginationPage}>
                  {t('exportSales.paginationPage', { current: currentPage, total: totalPages })}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage >= totalPages}
                >
                  {t('exportSales.paginationNext')}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
