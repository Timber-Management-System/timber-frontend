'use client';

/**
 * FR-43 Export Sales - standard list page with S-08.12 popups.
 *
 *   New export order -> ExportSaleFormDialog (3-step progressive disclosure)
 *   Reference / ••• > View -> ExportSaleDetailsDialog (S-08.12 documents & shipment review)
 *   ••• > Edit -> ExportSaleFormDialog (draft or pending docs only)
 *   ••• > Release for dispatch / Reject -> ConfirmDialog (BR-12 / BR-09)
 */
import { useEffect, useMemo, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { decideExportSale } from '../api/export-sales.api';
import { useExportSales } from '../hooks/useExportSales';
import type { ExportOrderStatus, ExportSaleDecision, ExportSaleItem } from '../types/export-sales.types';

import { ExportSaleDetailsDialog } from './ExportSaleDetailsDialog';
import { ExportSaleFormDialog } from './ExportSaleFormDialog';
import styles from './ExportSalesPage.module.css';
import {
  DOC_STATUS_TONE,
  ORDER_STATUS_TONE,
  docStatusKey,
  formatMoney,
  getBlockingDocuments,
  isDecidable,
  isEditable,
  orderStatusKey,
} from './status';

const AREA: Area = 'customers-sales';

const ALL_STATUSES: ExportOrderStatus[] = [
  'DRAFT',
  'PENDING_DOCS',
  'DOCS_READY',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED',
];

type QuickFilter = 'ALL' | 'DISPATCHED' | 'BLOCKED';

type Popup =
  | { kind: 'create' }
  | { kind: 'view'; itemId: string }
  | { kind: 'edit'; itemId: string }
  | { kind: 'approve'; itemId: string }
  | { kind: 'reject'; itemId: string }
  | null;
function csvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function ExportSalesPage() {
  const t = useT();
  const locale = useLocale();
  const { items, loading, error, replace } = useExportSales();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const canApprove = usePermission(AREA, 'A');

  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExportOrderStatus | 'ALL'>('ALL');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('ALL');

  const close = () => setPopup(null);
  const open = (next: Popup) => {
    setMessage('');
    setPopup(next);
  };

  const saved = (item: ExportSaleItem, text: string) => {
    replace(item);
    setMessage(text);
  };

  const activeItem = popup && popup.kind !== 'create' ? (items.find((i) => i.id === popup.itemId) ?? null) : null;
  const viewedItem = popup?.kind === 'view' ? activeItem : null;
  const hasOpenPopup = popup?.kind === 'create' || Boolean(activeItem);
  useEffect(() => {
    if (!hasOpenPopup) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [hasOpenPopup]);
  async function decide(item: ExportSaleItem, decision: ExportSaleDecision, reason: string) {
    const cleanReason = reason.trim();
    if (decision === 'REJECTED' && !cleanReason) {
      throw new Error(t('validation.required'));
    }
    const updated = await decideExportSale(item.id, decision, cleanReason);
    saved(
      updated,
      t(decision === 'APPROVED' ? 'exportSales.approvedMsg' : 'exportSales.rejectedMsg', {
        ref: item.reference,
      }),
    );
  }

  function actionsFor(item: ExportSaleItem): RowMenuItem[] {
    const decidable = isDecidable(item.orderStatus);
    const br12Blocked = getBlockingDocuments(item.documents).length > 0;
    const actions: RowMenuItem[] = [
      { label: t('common.view'), icon: 'eye', onSelect: () => open({ kind: 'view', itemId: item.id }) },
    ];
    if (canEdit && isEditable(item.orderStatus)) {
      actions.push({ label: t('common.edit'), icon: 'edit', onSelect: () => open({ kind: 'edit', itemId: item.id }) });
    }

    if (canApprove && decidable) {
      if (!br12Blocked) {
        actions.push({
          label: t('exportSales.releaseForDispatch'),
          icon: 'check',
          onSelect: () => open({ kind: 'approve', itemId: item.id }),
        });
      }

      actions.push({
        label: t('common.reject'),
        icon: 'blocked',
        danger: true,
        onSelect: () => open({ kind: 'reject', itemId: item.id }),
      });
    }
    return actions;
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchSearch =
        !q ||
        item.reference.toLowerCase().includes(q) ||
        item.salesOrderRef.toLowerCase().includes(q) ||
        item.customerName.toLowerCase().includes(q) ||
        item.destinationCountry.toLowerCase().includes(q) ||
        item.speciesGrade.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'ALL' || item.orderStatus === statusFilter;
      const matchQuick =
        quickFilter === 'ALL' ||
        (quickFilter === 'DISPATCHED' && (item.orderStatus === 'DISPATCHED' || item.orderStatus === 'DELIVERED')) ||
        (quickFilter === 'BLOCKED' && item.orderStatus === 'PENDING_DOCS' && item.documentStatus !== 'APPROVED');
      return matchSearch && matchStatus && matchQuick;
    });
  }, [items, search, statusFilter, quickFilter]);

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'ALL' || quickFilter !== 'ALL';

  function clearFilters() {
    setSearch('');
    setStatusFilter('ALL');
    setQuickFilter('ALL');
  }

  function applyQuickFilter(next: QuickFilter) {
    setStatusFilter('ALL');
    setQuickFilter((current) => (current === next ? 'ALL' : next));
  }

  function handleExportCsv() {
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
    const rows = filtered.map((item) => [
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

  const totalOrders = items.length;
  const dispatched = items.filter((i) => i.orderStatus === 'DISPATCHED' || i.orderStatus === 'DELIVERED').length;
  const blockedOrders = items.filter((i) => i.orderStatus === 'PENDING_DOCS' && i.documentStatus !== 'APPROVED').length;
  const totalVolumeM3 = items
    .filter((i) => i.orderStatus !== 'CANCELLED')
    .reduce((sum, i) => sum + (i.volumeM3 ?? 0), 0);
  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('dashboard.home'), href: '/dashboard' }, { label: t('exportSales.title') }]}
        title={t('exportSales.title')}
        description={t('exportSales.description')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'create' })}>
              {t('exportSales.new')}
            </Button>
          )
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      {/* Interactive KPI summary strip */}
      <div className={styles.stats} aria-label={t('exportSales.statsLabel')}>
        <button
          type="button"
          aria-pressed={quickFilter === 'ALL' && statusFilter === 'ALL'}
          className={`${styles.statCard} ${styles.statButton} ${quickFilter === 'ALL' && statusFilter === 'ALL' ? styles.statActive : ''}`}
          onClick={clearFilters}
        >
          <span className={styles.statLabel}>{t('exportSales.stat.totalOrders')}</span>
          <span className={styles.statValue}>{totalOrders}</span>
        </button>

        <button
          type="button"
          aria-pressed={quickFilter === 'DISPATCHED'}
          className={`${styles.statCard} ${styles.statButton} ${quickFilter === 'DISPATCHED' ? styles.statActive : ''}`}
          onClick={() => applyQuickFilter('DISPATCHED')}
        >
          <span className={styles.statLabel}>{t('exportSales.stat.dispatched')}</span>
          <span className={styles.statValue}>{dispatched}</span>
        </button>

        <button
          type="button"
          aria-pressed={quickFilter === 'BLOCKED'}
          className={`${styles.statCard} ${styles.statButton} ${quickFilter === 'BLOCKED' ? styles.statActive : ''}`}
          onClick={() => applyQuickFilter('BLOCKED')}
        >
          <span className={styles.statLabel}>{t('exportSales.stat.pendingDocs')}</span>
          <span className={styles.statValue}>{blockedOrders}</span>
          <span className={styles.statSub}>{t('exportSales.stat.br12Sub')}</span>
        </button>

        <div className={styles.statCard}>
          <span className={styles.statLabel}>{t('exportSales.stat.totalVolume')}</span>
          <span className={styles.statValue}>{totalVolumeM3.toFixed(2)} m³</span>
          <span className={styles.statSub}>{t('exportSales.stat.multiCurrencySub')}</span>
        </div>
      </div>

      {/* Search + status filter + CSV toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <span className={styles.searchIcon} aria-hidden="true">
            <Icon name="search" size={15} />
          </span>
          <input
            type="search"
            className={styles.searchInput}
            placeholder={t('exportSales.searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t('exportSales.searchAria')}
          />
        </div>

        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => {
            setQuickFilter('ALL');
            setStatusFilter(e.target.value as ExportOrderStatus | 'ALL');
          }}
          aria-label={t('exportSales.filterAria')}
        >
          <option value="ALL">{t('exportSales.allStatuses')}</option>
          {ALL_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(orderStatusKey(status))}
            </option>
          ))}
        </select>

        {hasActiveFilters && (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            {t('exportSales.clearFilters')}
          </Button>
        )}

        <Button
          variant="secondary"
          leftIcon={<Icon name="arrowUpRight" />}
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
        >
          {t('exportSales.exportCsv')}
        </Button>
      </div>

      {/* Orders table card */}

      <div className={styles.card}>
        {loading && <p className={styles.muted}>{t('common.loading')}</p>}
        {Boolean(error) && (
          <div className={styles.emptyState}>
            <Callout tone="crit">{t('common.loadError')}</Callout>
          </div>
        )}
        {!loading && !error && filtered.length === 0 && (
          <div className={styles.emptyState}>
            <p className={styles.muted}>{t('common.noRecords')}</p>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                {t('exportSales.clearFilters')}
              </Button>
            )}
          </div>
        )}
        {!loading && !error && filtered.length > 0 && (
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
                {filtered.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <button
                        type="button"
                        className={styles.ref}
                        onClick={() => open({ kind: 'view', itemId: item.id })}
                      >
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
        )}
      </div>

      {/* Popups */}
      {(popup?.kind === 'create' || (popup?.kind === 'edit' && activeItem)) && (
        <ExportSaleFormDialog
          item={popup.kind === 'edit' ? (activeItem ?? undefined) : undefined}
          onClose={close}
          onSaved={(item, { created, draft, submittedDraft }) =>
            saved(
              item,
              t(
                draft
                  ? 'exportSales.draftMsg'
                  : submittedDraft
                    ? 'exportSales.submittedMsg'
                    : created
                      ? 'exportSales.createdMsg'
                      : 'exportSales.updatedMsg',
                { ref: item.reference },
              ),
            )
          }
        />
      )}

      {viewedItem && (
        <ExportSaleDetailsDialog
          item={viewedItem}
          onClose={close}
          onUpdated={
            canEdit || canApprove
              ? (updated, msg) => saved(updated, msg ?? t('exportSales.docUploadedMsg', { ref: updated.reference }))
              : undefined
          }
          onEdit={canEdit ? () => open({ kind: 'edit', itemId: viewedItem.id }) : undefined}
          onApprove={canApprove ? () => open({ kind: 'approve', itemId: viewedItem.id }) : undefined}
          onReject={canApprove ? () => open({ kind: 'reject', itemId: viewedItem.id }) : undefined}
        />
      )}

      {popup?.kind === 'approve' && activeItem && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('exportSales.approveTitle', { ref: activeItem.reference })}
          description={t('exportSales.approveText')}
          confirmLabel={t('exportSales.releaseForDispatch')}
          reason={{
            label: t('exportSales.field.decisionReason'),
            hint: t('exportSales.reasonOptional'),
          }}
          onConfirm={(reason) => decide(activeItem, 'APPROVED', reason)}
        />
      )}

      {popup?.kind === 'reject' && activeItem && (
        <ConfirmDialog
          open
          onClose={close}
          title={t('exportSales.rejectTitle', { ref: activeItem.reference })}
          description={t('exportSales.rejectText')}
          confirmLabel={t('common.reject')}
          tone="danger"
          reason={{ label: t('common.reason'), required: true }}
          onConfirm={(reason) => decide(activeItem, 'REJECTED', reason)}
        />
      )}
    </div>
  );
}
