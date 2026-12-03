'use client';

/**
- FR-43 Export Sales - standard list page with S-08.12 popups.
 *
-   New export order -> ExportSaleFormDialog (3-step progressive disclosure)
-   Reference / ••• > View -> ExportSaleDetailsDialog (S-08.12 documents & verification review)
-   ••• > Edit -> ExportSaleFormDialog (draft, pending docs, or allowed fields in revision)
-   ••• > Release for dispatch -> DispatchReleaseDialog (verified BR-12 summary)
-   ••• > Mark as dispatched -> MarkDispatchedDialog (Transport authority)
-   ••• > Reject -> ConfirmDialog (BR-09 cancellation with required reason)
 */
import { useEffect, useMemo, useRef, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { Icon } from '@/shared/components/ui/Icon';
import type { RowMenuItem } from '@/shared/components/ui/RowMenu';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { decideExportSale, dispatchExportSale } from '../api/export-sales.api';
import { useExportSales } from '../hooks/useExportSales';
import type {
  ExportOrderStatus,
  ExportSaleDecision,
  ExportSaleDispatchInput,
  ExportSaleItem,
} from '../types/export-sales.types';
import { DispatchReleaseDialog } from './details/DispatchReleaseDialog';
import { MarkDispatchedDialog } from './details/MarkDispatchedDialog';
import { ExportSalesStats, matchesQuickFilter, type QuickFilter } from './list/ExportSalesStats';
import { ExportSalesTable, downloadExportSalesCsv } from './list/ExportSalesTable';
import { canEditOrderDetails, getMissingMandatoryDocs, isReadyForDispatchRelease } from './revision';
import { isCancellable, isDecidable, isDispatchable, orderStatusKey } from './status';
import { ExportSaleDetailsDialog } from './ExportSaleDetailsDialog';
import { ExportSaleFormDialog } from './ExportSaleFormDialog';
import styles from './ExportSalesPage.module.css';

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

type Popup =
  | { kind: 'create' }
  | { kind: 'view'; itemId: string }
  | { kind: 'edit'; itemId: string }
  | { kind: 'approve'; itemId: string }
  | { kind: 'reject'; itemId: string }
  | { kind: 'dispatch'; itemId: string }
  | null;

export function ExportSalesPage() {
  const t = useT();
  const { items, loading, error, replace } = useExportSales();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const canApprove = usePermission(AREA, 'A');
  const canDispatch = usePermission(TRANSPORT_AREA, 'U');

  const [popup, setPopup] = useState<Popup>(null);
  const handoffTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  // `null` defers to role default (DOCS_READY for Transport, ALL for others) until the user changes it.
  const [statusFilterChoice, setStatusFilterChoice] = useState<ExportOrderStatus | 'ALL' | null>(null);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('ALL');
  const [alertOnly, setAlertOnly] = useState(false);
  const statusFilter: ExportOrderStatus | 'ALL' = statusFilterChoice ?? (canDispatch ? 'DOCS_READY' : 'ALL');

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
  const open = (next: Popup) => {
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

  async function markDispatched(item: ExportSaleItem, input: ExportSaleDispatchInput) {
    const updated = await dispatchExportSale(item.id, input);
    saved(updated, t('exportSales.dispatchedMsg', { ref: item.reference }));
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

  const roleAlert = useMemo(() => {
    const formatRefs = (list: ExportSaleItem[]) => {
      const shown = list
        .slice(0, 3)
        .map((i) => i.reference)
        .join(', ');
      return list.length > 3 ? `${shown} (+${list.length - 3})` : shown;
    };

    if (canEdit && !canApprove) {
      const pending = items.filter((i) => i.orderStatus === 'REVISION_REQUIRED');
      if (pending.length > 0) {
        return {
          tone: 'crit' as const,
          status: 'REVISION_REQUIRED' as ExportOrderStatus,
          items: pending,
          text: t('exportSales.alertSalesRevision', { refs: formatRefs(pending) }),
        };
      }
    }

    if (canApprove) {
      const pending = items.filter(
        (i) => i.orderStatus === 'PENDING_DOCS' && getMissingMandatoryDocs(i.documents).length === 0,
      );
      if (pending.length > 0) {
        return {
          tone: 'warn' as const,
          status: 'PENDING_DOCS' as ExportOrderStatus,
          items: pending,
          text: t('exportSales.alertManagementPending', { refs: formatRefs(pending) }),
        };
      }
    }

    if (canDispatch) {
      const ready = items.filter((i) => i.orderStatus === 'DOCS_READY');
      if (ready.length > 0) {
        return {
          tone: 'ok' as const,
          status: 'DOCS_READY' as ExportOrderStatus,
          items: ready,
          text: t('exportSales.alertTransportReady', { refs: formatRefs(ready) }),
        };
      }
    }

    return null;
  }, [items, canEdit, canApprove, canDispatch, t]);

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
        <Callout tone={roleAlert.tone}>
          {roleAlert.text}{' '}
          {roleAlert.items.length === 1 ? (
            <Button variant="secondary" size="sm" onClick={() => open({ kind: 'view', itemId: roleAlert.items[0].id })}>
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
        </Callout>
      )}

      {/* Interactive KPI summary strip */}
      <ExportSalesStats
        items={items}
        quickFilter={quickFilter}
        statusFilter={statusFilter}
        onClearFilters={clearFilters}
        onToggleQuickFilter={applyQuickFilter}
      />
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
      </div>

      {/* Orders table card */}
      <ExportSalesTable
        items={filtered}
        loading={loading}
        error={error}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={clearFilters}
        onView={(itemId) => open({ kind: 'view', itemId })}
        actionsFor={actionsFor}
      />

      {/* Popups */}
      {(popup?.kind === 'create' || (popup?.kind === 'edit' && activeItem)) && (
        <ExportSaleFormDialog
          item={popup.kind === 'edit' ? (activeItem ?? undefined) : undefined}
          onClose={close}
          onSaved={(item, { created, draft, submittedDraft }) => {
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
          }}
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
          onDispatch={canDispatch ? () => open({ kind: 'dispatch', itemId: viewedItem.id }) : undefined}
        />
      )}

      {popup?.kind === 'approve' && activeItem && (
        <DispatchReleaseDialog
          item={activeItem}
          onClose={close}
          onConfirm={(reason) => decide(activeItem, 'APPROVED', reason)}
        />
      )}
      {popup?.kind === 'dispatch' && activeItem && (
        <MarkDispatchedDialog
          item={activeItem}
          onClose={close}
          onConfirm={(input) => markDispatched(activeItem, input)}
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
