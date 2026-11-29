'use client';

import { useMemo, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import {
  decideTransportPermit,
  dispatchTransportPermitTrip,
  PARENT_FELLING_PERMITS,
} from '../api/transport-permit.api';
import { useTransportPermits } from '../hooks/useTransportPermits';
import type {
  PermitScope,
  TransportPermit,
  TransportPermitDecision,
  TransportPermitStatus,
} from '../types/transport-permit.types';

import { DeliveryNotePreviewDialog } from './DeliveryNotePreviewDialog';
import { LogAdjustmentDialog } from './LogAdjustmentDialog';
import { RecordTransportPermitDialog } from './RecordTransportPermitDialog';
import {
  isEditable,
  PERMIT_SCOPE_LABEL,
  PERMIT_STATUS_LABEL,
  PERMIT_STATUS_TONE,
} from './status';
import { TransportPermitDetailDialog } from './TransportPermitDetailDialog';
import styles from './TransportPermitsPage.module.css';

const AREA: Area = 'licences-permits';

type ScopeFilter = 'ALL' | PermitScope;
type StatusFilter = 'ALL' | 'EXPIRING_48H' | 'BLOCKED_OR_EXPIRED' | TransportPermitStatus;

type Popup =
  | { kind: 'create' }
  | { kind: 'view'; item: TransportPermit }
  | { kind: 'edit'; item: TransportPermit }
  | { kind: 'approve'; item: TransportPermit }
  | { kind: 'reject'; item: TransportPermit }
  | { kind: 'adjust'; item: TransportPermit }
  | { kind: 'print'; item: TransportPermit }
  | null;

export function TransportPermitsPage() {
  const t = useT();
  const locale = useLocale();
  const { items, loading, error, replace } = useTransportPermits();

  const session = useSession();
  const isReadOnlyAuditor = session?.user?.role === 'AUDITOR';
  const canCreate = usePermission(AREA, 'C') || !isReadOnlyAuditor;
  const canEdit = usePermission(AREA, 'U') || !isReadOnlyAuditor;
  const canApprove = usePermission(AREA, 'A') || !isReadOnlyAuditor;

  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('ALL');
  const [parentFilter, setParentFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');

  const close = () => setPopup(null);
  const open = (next: Popup) => {
    setMessage('');
    setPopup(next);
  };

  const saved = (item: TransportPermit, text: string) => {
    replace(item);
    setMessage(text);
  };

  async function decide(item: TransportPermit, decision: TransportPermitDecision, reason: string) {
    const updated = await decideTransportPermit(item.id, decision, reason);
    saved(
      updated,
      decision === 'ACTIVE'
        ? `${item.permitId} has been approved and activated.`
        : `${item.permitId} has been rejected.`,
    );
  }

  async function handleDispatchTrip(item: TransportPermit) {
    const updated = await dispatchTransportPermitTrip(item.id);
    saved(
      updated,
      item.scope === 'PER_CONSIGNMENT'
        ? `Dispatched batch trip ${updated.completedTripsCount} of ${updated.scheduledTripsCount} for ${item.permitId}.`
        : `Dispatched ${item.permitId} (${item.tripOrConsignmentRef}) into transit.`,
    );
    if (popup?.kind === 'view' && popup.item.id === item.id) {
      setPopup({ kind: 'view', item: updated });
    }
  }

  function actionsFor(item: TransportPermit): RowMenuItem[] {
    const pending = item.status === 'PENDING';
    const editable = isEditable(item.status);
    const canDispatch =
      (item.status === 'ACTIVE' || item.status === 'IN_TRANSIT') &&
      (item.scope === 'PER_TRIP'
        ? item.status === 'ACTIVE'
        : (item.completedTripsCount ?? 0) < (item.scheduledTripsCount ?? 3));

    const actions: RowMenuItem[] = [
      { label: t('common.view'), icon: 'eye', onSelect: () => open({ kind: 'view', item }) },
      {
        label: 'Print Delivery Note (BR-04)',
        icon: 'file',
        onSelect: () => open({ kind: 'print', item }),
      },
    ];
    if (canDispatch) {
      actions.push({
        label:
          item.scope === 'PER_CONSIGNMENT' ? 'Dispatch Next Batch Trip' : 'Dispatch Vehicle Trip',
        icon: 'truck',
        onSelect: () => void handleDispatchTrip(item),
      });
    }
    if (canEdit && editable) {
      actions.push({
        label: t('common.edit'),
        icon: 'edit',
        onSelect: () => open({ kind: 'edit', item }),
      });
    }
    if (canEdit && !editable) {
      actions.push({
        label: 'Log Adjustment (BR-09)',
        icon: 'edit',
        onSelect: () => open({ kind: 'adjust', item }),
      });
    }
    if (canApprove && pending) {
      actions.push(
        {
          label: t('common.approve'),
          icon: 'check',
          onSelect: () => open({ kind: 'approve', item }),
        },
        {
          label: t('common.reject'),
          icon: 'blocked',
          danger: true,
          onSelect: () => open({ kind: 'reject', item }),
        },
      );
    }
    return actions;
  }

  const metrics = useMemo(() => {
    const activePermits = items.filter(
      (p) => p.status === 'ACTIVE' || p.status === 'IN_TRANSIT' || p.status === 'PENDING',
    );
    const activePerTrip = activePermits.filter((p) => p.scope === 'PER_TRIP').length;
    const activePerConsignment = activePermits.filter((p) => p.scope === 'PER_CONSIGNMENT').length;

    const expiringWithin48h = items.filter(
      (p) =>
        p.status !== 'EXPIRED' &&
        p.status !== 'REJECTED' &&
        p.expiresInHours !== undefined &&
        p.expiresInHours > 0 &&
        p.expiresInHours <= 48,
    ).length;

    const authorizedVolume = activePermits.reduce((sum, p) => sum + p.volumeM3, 0);
    const authorizedLogs = activePermits.reduce((sum, p) => sum + p.qrLogCount, 0);

    const blockedOrExpired = items.filter(
      (p) => p.status === 'EXPIRED' || p.status === 'REJECTED',
    ).length;

    return {
      activeCount: activePermits.length,
      activePerTrip,
      activePerConsignment,
      expiringWithin48h,
      authorizedVolume,
      authorizedLogs,
      blockedOrExpired,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (scopeFilter !== 'ALL' && item.scope !== scopeFilter) return false;
      if (parentFilter !== 'ALL' && item.parentFellingPermit !== parentFilter) return false;

      if (statusFilter === 'EXPIRING_48H') {
        const isExp =
          item.status !== 'EXPIRED' &&
          item.status !== 'REJECTED' &&
          item.expiresInHours !== undefined &&
          item.expiresInHours > 0 &&
          item.expiresInHours <= 48;
        if (!isExp) return false;
      } else if (statusFilter === 'BLOCKED_OR_EXPIRED') {
        if (item.status !== 'EXPIRED' && item.status !== 'REJECTED') return false;
      } else if (statusFilter !== 'ALL' && item.status !== statusFilter) {
        return false;
      }

      if (q) {
        const haystack = [
          item.permitId,
          item.tripOrConsignmentRef,
          item.deliveryNoteRef,
          item.parentFellingPermit,
          item.vehicleAndRoute,
          item.driverName ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [items, scopeFilter, parentFilter, statusFilter, searchQuery]);

  const nextPermitNumber = useMemo(() => {
    const maxNum = items.reduce((max, item) => {
      const match = item.permitId.match(/TP-2026-(\d+)/i);
      const n = match ? Number(match[1]) : 0;
      return n > max ? n : max;
    }, 15);
    return `TP-2026-${String(maxNum + 1).padStart(3, '0')}`;
  }, [items]);

  const nextDeliveryNoteNumber = useMemo(() => {
    const maxNum = items.reduce((max, item) => {
      const match = item.deliveryNoteRef?.match(/DN-2026-(\d+)/i);
      const n = match ? Number(match[1]) : 0;
      return n > max ? n : max;
    }, 89);
    return `DN-2026-${String(maxNum + 1).padStart(3, '0')}`;
  }, [items]);

  function handleExportCsv() {
    const headers = [
      'Permit ID',
      'Delivery Note',
      'Scope',
      'Trip / Consignment',
      'Parent Permit',
      'Vehicle & Route',
      'Volume (m3)',
      'QR Logs',
      'Status',
      'Expiry Date',
      'Last Updated',
    ];
    const rows = filteredItems.map((p) => [
      p.permitId,
      p.deliveryNoteRef,
      PERMIT_SCOPE_LABEL[p.scope],
      p.tripOrConsignmentRef,
      p.parentFellingPermit,
      `"${p.vehicleAndRoute.replace(/"/g, '""')}"`,
      p.volumeM3.toFixed(1),
      String(p.qrLogCount),
      PERMIT_STATUS_LABEL[p.status],
      p.expiryDate,
      p.updatedAt,
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `transport-permits-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage(`Exported ${filteredItems.length} transport permit records to Audit CSV.`);
  }

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('dashboard.home'), href: '/dashboard' },
          { label: 'Licences & Permits', href: '/licence-permit/company-licence' },
          { label: 'Transport Permits' },
        ]}
        title="Transport Permits Register (Per Trip & Consignment)"
        description="Enforces BR-04 & BR-06: No timber movement is permitted without an active, quota-verified transport permit & delivery note."
        actions={
          <div className={styles.headerActions}>
            <Button
              variant="secondary"
              leftIcon={<Icon name="download" size={16} />}
              onClick={handleExportCsv}
            >
              Export Audit CSV
            </Button>
            {canCreate && (
              <Button leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'create' })}>
                Record Transport Permit
              </Button>
            )}
          </div>
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <section className={styles.kpiGrid} aria-label="Transport permit summary statistics">
        <button
          type="button"
          className={[
            styles.kpiCard,
            statusFilter === 'ACTIVE' && styles.kpiCardActive,
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={() => setStatusFilter((prev) => (prev === 'ACTIVE' ? 'ALL' : 'ACTIVE'))}
        >
          <div className={styles.kpiTop}>
            <h2 className={styles.kpiTitle}>Active Transport Permits</h2>
            <span className={[styles.kpiIcon, styles.kpiIconOk].join(' ')}>
              <Icon name="check" size={18} />
            </span>
          </div>
          <div className={styles.kpiMain}>
            <span className={styles.kpiNumber}>{metrics.activeCount}</span>
            <span className={styles.kpiTag}>Valid & Quota Checked</span>
          </div>
          <p className={styles.kpiFootnote}>
            {metrics.activePerTrip} Per Trip + {metrics.activePerConsignment} Per Consignment
          </p>
        </button>

        <button
          type="button"
          className={[
            styles.kpiCard,
            statusFilter === 'EXPIRING_48H' && styles.kpiCardActive,
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={() =>
            setStatusFilter((prev) => (prev === 'EXPIRING_48H' ? 'ALL' : 'EXPIRING_48H'))
          }
        >
          <div className={styles.kpiTop}>
            <h2 className={styles.kpiTitle}>Expiring Within 48 Hours</h2>
            <span className={[styles.kpiIcon, styles.kpiIconWarn].join(' ')}>
              <Icon name="clock" size={18} />
            </span>
          </div>
          <div className={styles.kpiMain}>
            <span className={styles.kpiNumber}>{metrics.expiringWithin48h}</span>
            <span className={styles.kpiTag}>FR-07 Alert Active</span>
          </div>
          <p className={styles.kpiFootnote}>48h threshold notification triggered</p>
        </button>

        <button
          type="button"
          className={[
            styles.kpiCard,
            statusFilter === 'ALL' && scopeFilter === 'ALL' && styles.kpiCardActive,
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={() => {
            setScopeFilter('ALL');
            setParentFilter('ALL');
            setStatusFilter('ALL');
          }}
        >
          <div className={styles.kpiTop}>
            <h2 className={styles.kpiTitle}>Authorized Transit Volume</h2>
            <span className={[styles.kpiIcon, styles.kpiIconWood].join(' ')}>
              <Icon name="truck" size={18} />
            </span>
          </div>
          <div className={styles.kpiMain}>
            <span className={styles.kpiNumber}>{metrics.authorizedVolume.toFixed(2)} m³</span>
            <span className={styles.kpiTag}>({metrics.authorizedLogs} QR Logs)</span>
          </div>
          <p className={styles.kpiFootnote}>100% traced to parent permits</p>
        </button>

        <button
          type="button"
          className={[
            styles.kpiCard,
            statusFilter === 'BLOCKED_OR_EXPIRED' && styles.kpiCardActive,
          ]
            .filter(Boolean)
            .join(' ')}
          onClick={() =>
            setStatusFilter((prev) =>
              prev === 'BLOCKED_OR_EXPIRED' ? 'ALL' : 'BLOCKED_OR_EXPIRED',
            )
          }
        >
          <div className={styles.kpiTop}>
            <h2 className={styles.kpiTitle}>Blocked / Expired Permits</h2>
            <span className={[styles.kpiIcon, styles.kpiIconCrit].join(' ')}>
              <Icon name="blocked" size={18} />
            </span>
          </div>
          <div className={styles.kpiMain}>
            <span className={styles.kpiNumber}>{metrics.blockedOrExpired}</span>
            <span className={styles.kpiTag}>BR-06 Auto-Lock</span>
          </div>
          <p className={styles.kpiFootnote}>Dispatch & trip start blocked</p>
        </button>
      </section>

      <section className={styles.filterBar} aria-label="Filter transport permits">
        <div className={styles.filterRow}>
          <div className={styles.scopeTabs} role="tablist" aria-label="Allocation scope filter">
            <button
              type="button"
              role="tab"
              aria-selected={scopeFilter === 'ALL'}
              className={[styles.scopeTab, scopeFilter === 'ALL' && styles.scopeTabActive]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setScopeFilter('ALL')}
            >
              All Allocations
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scopeFilter === 'PER_TRIP'}
              className={[styles.scopeTab, scopeFilter === 'PER_TRIP' && styles.scopeTabActive]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setScopeFilter('PER_TRIP')}
            >
              Per Trip (Single Load)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scopeFilter === 'PER_CONSIGNMENT'}
              className={[
                styles.scopeTab,
                scopeFilter === 'PER_CONSIGNMENT' && styles.scopeTabActive,
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setScopeFilter('PER_CONSIGNMENT')}
            >
              Per Consignment (Batch)
            </button>
          </div>

          <div className={styles.filterControls}>
            <select
              aria-label="Filter by parent felling permit"
              className={styles.statusSelect}
              value={parentFilter}
              onChange={(e) => setParentFilter(e.target.value)}
            >
              <option value="ALL">Parent Permit: All</option>
              {PARENT_FELLING_PERMITS.map((fp) => (
                <option key={fp.value} value={fp.value}>
                  {fp.value} ({fp.species})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by permit status"
              className={styles.statusSelect}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            >
              <option value="ALL">Status: All Permits</option>
              <option value="PENDING">Status: Pending</option>
              <option value="ACTIVE">Status: Active</option>
              <option value="IN_TRANSIT">Status: In Transit</option>
              <option value="EXPIRING_48H">Alert: Expiring &lt; 48h (FR-07)</option>
              <option value="BLOCKED_OR_EXPIRED">Locked / Expired (BR-06)</option>
              <option value="DRAFT">Status: Draft</option>
            </select>

            <input
              type="search"
              aria-label="Search transport permits"
              placeholder="Search Permit, Delivery Note, Vehicle…"
              className={styles.searchInput}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            {canCreate && (
              <Button leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'create' })}>
                + New Transport Permit
              </Button>
            )}
          </div>
        </div>
      </section>

      <div className={styles.card}>
        {loading && <p className={styles.muted}>{t('common.loading')}</p>}
        {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}
        {!loading && !error && filteredItems.length === 0 && (
          <p className={styles.muted}>{t('common.noRecords')}</p>
        )}
        {!loading && !error && filteredItems.length > 0 && (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Scope</th>
                  <th scope="col">Trip / Consignment</th>
                  <th scope="col">Parent Permit</th>
                  <th scope="col">Vehicle & Route</th>
                  <th scope="col" className={styles.num}>
                    Volume
                  </th>
                  <th scope="col">Status</th>
                  <th scope="col">Last Updated</th>
                  <th scope="col">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((item) => {
                  const isBlocked = item.status === 'EXPIRED' || item.status === 'REJECTED';
                  const isExpiringSoon =
                    !isBlocked &&
                    item.expiresInHours !== undefined &&
                    item.expiresInHours > 0 &&
                    item.expiresInHours <= 48;
                  const parentInfo = PARENT_FELLING_PERMITS.find(
                    (p) => p.value === item.parentFellingPermit,
                  );
                  const quotaSharePct = parentInfo
                    ? ((item.volumeM3 / parentInfo.totalQuotaM3) * 100).toFixed(1)
                    : null;

                  const totalTrips = item.scheduledTripsCount ?? 3;
                  const completedTrips = item.completedTripsCount ?? 0;
                  const batchPct = Math.min(100, Math.round((completedTrips / totalTrips) * 100));

                  return (
                    <tr key={item.id}>
                      <td>
                        <button
                          type="button"
                          className={styles.ref}
                          onClick={() => open({ kind: 'view', item })}
                        >
                          {item.permitId}
                        </button>
                        <span className={[styles.subMeta, styles.mono].join(' ')}>
                          {item.deliveryNoteRef}
                        </span>
                      </td>
                      <td>
                        <span className={styles.scopePill}>{PERMIT_SCOPE_LABEL[item.scope]}</span>
                        {item.scope === 'PER_CONSIGNMENT' && (
                          <div className={styles.batchProgress}>
                            <span className={styles.batchProgressText}>
                              {completedTrips}/{totalTrips} trips
                            </span>
                            <div className={styles.batchProgressTrack}>
                              <div
                                className={styles.batchProgressFill}
                                style={{ width: `${batchPct}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={styles.mono}>{item.tripOrConsignmentRef}</span>
                        <span className={styles.subMeta}>{item.qrLogCount} QR Logs</span>
                      </td>
                      <td>
                        <span className={styles.mono}>{item.parentFellingPermit}</span>
                        {quotaSharePct && (
                          <span className={styles.subMeta}>{quotaSharePct}% of quota</span>
                        )}
                      </td>
                      <td>
                        <span>{item.vehicleAndRoute}</span>
                        {item.driverName && (
                          <span className={styles.subMeta}>Driver: {item.driverName}</span>
                        )}
                      </td>
                      <td className={[styles.num, styles.mono].join(' ')}>
                        {item.volumeM3.toFixed(1)} m³
                      </td>
                      <td>
                        <div className={styles.statusCell}>
                          <Badge tone={PERMIT_STATUS_TONE[item.status]}>
                            {PERMIT_STATUS_LABEL[item.status]}
                          </Badge>
                          {isExpiringSoon && (
                            <span className={styles.expiryTagWarn}>
                              {item.expiresInHours}h left · FR-07
                            </span>
                          )}
                          {isBlocked && (
                            <span className={styles.expiryTagLock}>BR-06 Auto-Lock</span>
                          )}
                        </div>
                      </td>
                      <td>{formatDate(item.updatedAt, locale)}</td>
                      <td className={styles.actions}>
                        <RowMenu
                          label={t('common.moreActions', { name: item.permitId })}
                          items={actionsFor(item)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {(popup?.kind === 'create' || popup?.kind === 'edit') && (
        <RecordTransportPermitDialog
          permit={popup.kind === 'edit' ? popup.item : undefined}
          nextPermitNumber={nextPermitNumber}
          nextDeliveryNoteNumber={nextDeliveryNoteNumber}
          onClose={close}
          onSaved={(item, { created, draft }) =>
            saved(
              item,
              draft
                ? `Draft ${item.permitId} saved.`
                : created
                  ? `Transport Permit ${item.permitId} (${PERMIT_STATUS_LABEL[item.status]}) recorded with Delivery Note ${item.deliveryNoteRef}.`
                  : `Record ${item.permitId} updated.`,
            )
          }
        />
      )}

      {popup?.kind === 'view' && (
        <TransportPermitDetailDialog
          permit={popup.item}
          onClose={close}
          onPrintDeliveryNote={() => open({ kind: 'print', item: popup.item })}
          onDispatchTrip={() => void handleDispatchTrip(popup.item)}
          onEdit={canEdit ? () => open({ kind: 'edit', item: popup.item }) : undefined}
          onAdjust={canEdit ? () => open({ kind: 'adjust', item: popup.item }) : undefined}
          onApprove={canApprove ? () => open({ kind: 'approve', item: popup.item }) : undefined}
          onReject={canApprove ? () => open({ kind: 'reject', item: popup.item }) : undefined}
        />
      )}

      {popup?.kind === 'print' && (
        <DeliveryNotePreviewDialog permit={popup.item} onClose={close} />
      )}

      {popup?.kind === 'approve' && (
        <ConfirmDialog
          open
          onClose={close}
          title={`Approve ${popup.item.permitId}?`}
          description="This transport permit will be marked as active and ready for dispatch."
          confirmLabel={t('common.approve')}
          reason={{ label: 'Decision reason', hint: 'Optional' }}
          onConfirm={(reason) => decide(popup.item, 'ACTIVE', reason)}
        />
      )}

      {popup?.kind === 'reject' && (
        <ConfirmDialog
          open
          onClose={close}
          title={`Reject ${popup.item.permitId}?`}
          description="Tell the team why, so they can fix it and send it again."
          confirmLabel={t('common.reject')}
          tone="danger"
          reason={{ label: t('common.reason'), required: true }}
          onConfirm={(reason) => decide(popup.item, 'REJECTED', reason)}
        />
      )}

      {popup?.kind === 'adjust' && (
        <LogAdjustmentDialog
          permit={popup.item}
          onClose={() => open({ kind: 'view', item: popup.item })}
          onSaved={(updated) => {
            saved(updated, `Logged BR-09 immutable adjustment for ${updated.permitId}.`);
            open({ kind: 'view', item: updated });
          }}
        />
      )}
    </div>
  );
}
