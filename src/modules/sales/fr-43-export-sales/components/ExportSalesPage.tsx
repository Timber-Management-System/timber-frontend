'use client';

/**
 * FR-43 Export Sales - standard list page with S-08.12 popups.
 *
 *   New export order -> ExportSaleFormDialog (3-step progressive disclosure)
 *   Reference / ••• > View -> ExportSaleDetailsDialog (S-08.12 documents & verification review)
 *   ••• > Edit -> ExportSaleFormDialog (draft, pending docs, or allowed fields in revision)
 *   ••• > Release for dispatch -> DispatchReleaseDialog (verified BR-12 summary)
 *   ••• > Mark as dispatched -> MarkDispatchedDialog (Transport authority)
 *   ••• > Reject -> ConfirmDialog (BR-09 cancellation with required reason)
 */
import { useEffect, useMemo, useRef, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import type { RowMenuItem } from '@/shared/components/ui/RowMenu';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { decideExportSale, dispatchExportSale } from '../api/export-sales.api';
import { useExportSales } from '../hooks/useExportSales';
import type {
  ExportOrderStatus,
  ExportSaleDecision,
  ExportSaleDispatchInput,
  ExportSaleItem,
} from '../types/export-sales.types';
import { ExportSalesDialogs, type ExportSalesPopup } from './ExportSalesDialogs';
import styles from './ExportSalesPage.module.css';
import { exportExportSalesPdf } from './list/export-sales-pdf';
import { ExportSalesStats, matchesQuickFilter, type QuickFilter } from './list/ExportSalesStats';
import { ExportSalesTable, downloadExportSalesCsv } from './list/ExportSalesTable';
import { canEditOrderDetails, isReadyForDispatchRelease } from './revision';
import { getRoleAlert, isCancellable, isDecidable, isDispatchable, orderStatusKey } from './status';

const AREA: Area = 'customers-sales';
const TRANSPORT_AREA: Area = 'transport';
const ALL_STATUSES: ExportOrderStatus[] = [
  'DRAFT',
  'PENDING_DOCS',
  'REVISION_REQUIRED',
  'DOCS_READY',
  'DISPATCHED',
  'DELIVERED',
  'CANCELLED',
];

export function ExportSalesPage() {
  const t = useT();
  const locale = useLocale();
  const { items, loading, error, replace } = useExportSales();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const canApprove = usePermission(AREA, 'A');
  const canDispatch = usePermission(TRANSPORT_AREA, 'U');

  const [popup, setPopup] = useState<ExportSalesPopup>(null);
  const handoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilterChoice, setStatusFilterChoice] = useState<ExportOrderStatus | 'ALL' | null>(null);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('ALL');
  const [alertOnly, setAlertOnly] = useState(false);
  // Transport staff open on the orders waiting to leave. Anyone who also edits orders sees all of them.
  const statusFilter: ExportOrderStatus | 'ALL' =
    statusFilterChoice ?? (canDispatch && !canCreate && !canEdit ? 'DOCS_READY' : 'ALL');

  const clearHandoffTimer = () => {
    if (handoffTimerRef.current !== null) {
      clearTimeout(handoffTimerRef.current);
      handoffTimerRef.current = null;
    }
  };
  useEffect(() => clearHandoffTimer, []);

  const close = () => {
    clearHandoffTimer();
    setPopup(null);
  };
  const open = (next: ExportSalesPopup) => {
    clearHandoffTimer();
    setMessage('');
    setPopup(next);
  };

  const saved = (item: ExportSaleItem, text: string) => {
    replace(item);
    setMessage(text);
  };

  const activeItem = popup && popup.kind !== 'create' ? (items.find((i) => i.id === popup.itemId) ?? null) : null;
  const viewedItem = popup?.kind === 'view' ? activeItem : null;
  const isDialogOpen = popup !== null && (popup.kind === 'create' || Boolean(activeItem));

  useEffect(() => {
    if (!isDialogOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isDialogOpen]);

  async function decide(item: ExportSaleItem, decision: ExportSaleDecision, reason: string) {
    const cleanReason = reason.trim();
    if (decision === 'REJECTED' && !cleanReason) throw new Error(t('validation.required'));
    const updated = await decideExportSale(item.id, decision, cleanReason);
    saved(
      updated,
      t(decision === 'APPROVED' ? 'exportSales.approvedMsg' : 'exportSales.rejectedMsg', { ref: item.reference }),
    );
  }

  async function markDispatched(item: ExportSaleItem, input: ExportSaleDispatchInput) {
    const updated = await dispatchExportSale(item.id, input);
    saved(updated, t('exportSales.dispatchedMsg', { ref: item.reference }));
  }

  function handleFormSaved(
    item: ExportSaleItem,
    { created, draft, submittedDraft }: { created: boolean; draft: boolean; submittedDraft: boolean },
  ) {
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
    );
    setPopup(null);
    if ((created && !draft) || item.orderStatus === 'REVISION_REQUIRED') {
      clearHandoffTimer();
      handoffTimerRef.current = setTimeout(() => {
        handoffTimerRef.current = null;
        setPopup({ kind: 'view', itemId: item.id });
      }, 150);
    }
  }

  function actionsFor(item: ExportSaleItem): RowMenuItem[] {
    const actions: RowMenuItem[] = [
      { label: t('common.view'), icon: 'eye', onSelect: () => open({ kind: 'view', itemId: item.id }) },
    ];
    if (canEdit && canEditOrderDetails(item)) {
      actions.push({
        label: item.orderStatus === 'REVISION_REQUIRED' ? t('exportSales.editAllowedFields') : t('common.edit'),
        icon: 'edit',
        onSelect: () => open({ kind: 'edit', itemId: item.id }),
      });
    }
    if (canApprove && isDecidable(item.orderStatus) && isReadyForDispatchRelease(item)) {
      actions.push({
        label: t('exportSales.releaseForDispatch'),
        icon: 'check',
        onSelect: () => open({ kind: 'approve', itemId: item.id }),
      });
    }
    if (canDispatch && isDispatchable(item.orderStatus)) {
      actions.push({
        label: t('exportSales.markAsDispatched'),
        icon: 'truck',
        onSelect: () => open({ kind: 'dispatch', itemId: item.id }),
      });
    }
    if (canApprove && isCancellable(item.orderStatus)) {
      actions.push({
        label: t('common.reject'),
        icon: 'blocked',
        danger: true,
        onSelect: () => open({ kind: 'reject', itemId: item.id }),
      });
    }
    return actions;
  }

  const roleAlert = useMemo(
    () => getRoleAlert(items, { canEdit, canApprove, canDispatch }, t),
    [items, canEdit, canApprove, canDispatch, t],
  );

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
      const matchQuick = matchesQuickFilter(item, quickFilter);
      const matchAlert = !alertOnly || !roleAlert || roleAlert.items.some((a) => a.id === item.id);
      return matchSearch && matchStatus && matchQuick && matchAlert;
    });
  }, [items, search, statusFilter, quickFilter, alertOnly, roleAlert]);

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'ALL' || quickFilter !== 'ALL' || alertOnly;

  function clearFilters() {
    setSearch('');
    setStatusFilterChoice('ALL');
    setQuickFilter('ALL');
    setAlertOnly(false);
  }

  function applyQuickFilter(next: QuickFilter) {
    setAlertOnly(false);
    setStatusFilterChoice('ALL');
    setQuickFilter((current) => (current === next ? 'ALL' : next));
  }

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
      {roleAlert && (
        <div className={`${styles.message} ${styles.alertCallout}`}>
          <Callout tone={roleAlert.tone}>
            <div className={styles.alertRow}>
              <span className={styles.alertText}>{roleAlert.text}</span>
              {roleAlert.items.length === 1 ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => open({ kind: 'view', itemId: roleAlert.items[0].id })}
                >
                  {t('common.view')}
                </Button>
              ) : (
                !alertOnly && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch('');
                      setQuickFilter('ALL');
                      setStatusFilterChoice('ALL');
                      setAlertOnly(true);
                    }}
                  >
                    {t('exportSales.alertShowOrders')}
                  </Button>
                )
              )}
            </div>
          </Callout>
        </div>
      )}

      <ExportSalesStats
        items={items}
        quickFilter={quickFilter}
        statusFilter={statusFilter}
        onClearFilters={clearFilters}
        onToggleQuickFilter={applyQuickFilter}
      />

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
            setAlertOnly(false);
            setQuickFilter('ALL');
            setStatusFilterChoice(e.target.value as ExportOrderStatus | 'ALL');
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
          onClick={() => downloadExportSalesCsv(filtered, t)}
          disabled={filtered.length === 0}
        >
          {t('exportSales.exportCsv')}
        </Button>

        <Button
          variant="secondary"
          leftIcon={<Icon name="file" />}
          onClick={() => exportExportSalesPdf(filtered, t, locale, hasActiveFilters)}
          disabled={filtered.length === 0}
        >
          {t('exportSales.exportPdf')}
        </Button>
      </div>

      <ExportSalesTable
        items={filtered}
        loading={loading}
        error={error}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
        onView={(itemId) => open({ kind: 'view', itemId })}
        actionsFor={actionsFor}
      />

      <ExportSalesDialogs
        popup={popup}
        activeItem={activeItem}
        viewedItem={viewedItem}
        canEdit={canEdit}
        canApprove={canApprove}
        canDispatch={canDispatch}
        onClose={close}
        onOpen={open}
        onSaved={saved}
        onFormSaved={handleFormSaved}
        onDecide={decide}
        onMarkDispatched={markDispatched}
      />
    </div>
  );
}