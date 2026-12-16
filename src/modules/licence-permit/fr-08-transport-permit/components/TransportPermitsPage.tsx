'use client';

import { useMemo, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { Meter } from '@/shared/components/ui/Meter';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { decideTransportPermit, dispatchTransportPermitTrip } from '../api/transport-permit.api';
import { useTransportFormOptions, useTransportPermits } from '../hooks/useTransportPermits';
import type {
  PermitScope,
  TransportPermit,
  TransportPermitDecision,
  TransportPermitStatus,
} from '../types/transport-permit.types';

import { DeliveryNotePreviewDialog } from './DeliveryNotePreviewDialog';
import { LogAdjustmentDialog } from './LogAdjustmentDialog';
import { RecordTransportPermitDialog } from './RecordTransportPermitDialog';
import { canDispatch, expiresSoon, isBlocked, isEditable, PERMIT_STATUS_TONE } from './status';
import { TransportPermitDetailDialog } from './TransportPermitDetailDialog';
import styles from './TransportPermitsPage.module.css';

const AREA: Area = 'licences-permits';
const STATUSES: TransportPermitStatus[] = ['DRAFT', 'PENDING', 'ACTIVE', 'IN_TRANSIT', 'EXPIRED', 'REJECTED'];
const SCOPES: PermitScope[] = ['PER_TRIP', 'PER_CONSIGNMENT'];

type Quick = '' | 'ACTIVE' | 'PENDING' | 'EXPIRING' | 'BLOCKED';
type Popup = { kind: 'approve' | 'reject' | 'adjust' | 'print'; item: TransportPermit } | null;

/**
 * FR-08 Transport permits (BR-04, BR-06): every load of timber travels under an active permit and
 * a delivery note. One "Record transport permit" button; the open record and the form are in the
 * address (?permit=…, ?form=new) so the browser Back button closes them instead of leaving the page.
 */
export function TransportPermitsPage() {
  const t = useT();
  const locale = useLocale();
  const session = useSession();
  const actor = session?.user?.fullName ?? '';
  const { items, loading, error, replace } = useTransportPermits();
  const { options, reload: reloadOptions } = useTransportFormOptions();

  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const canApprove = usePermission(AREA, 'A');
  const canMove = usePermission('transport', 'U') || canEdit;

  const [openId, setOpenId] = useUrlParam('permit');
  const [form, setForm] = useUrlParam('form');
  const [quick, setQuick] = useState<Quick>('');
  const [scope, setScope] = useState<PermitScope | ''>('');
  const [parent, setParent] = useState('');
  const [status, setStatus] = useState<TransportPermitStatus | ''>('');
  const [search, setSearch] = useState('');
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');

  const today = companyToday();
  const year = today.slice(0, 4);
  const viewing = items.find((i) => i.id === openId) ?? null;
  const editing = form && form !== 'new' ? (items.find((i) => i.id === form) ?? null) : null;
  const scopeLabel = (s: PermitScope) => t(`transportPermit.scope.${s}`);
  const statusLabel = (s: TransportPermitStatus) => t(`transportPermit.status.${s}`);
  const m3 = (n: number) => `${n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} m³`;

  const saved = (item: TransportPermit, text: string) => {
    replace(item);
    setMessage(text);
    // Logs on a saved permit are no longer free for another one.
    reloadOptions();
  };

  async function decide(item: TransportPermit, decision: TransportPermitDecision, reason: string) {
    const updated = await decideTransportPermit(item.id, decision, reason, actor);
    saved(
      updated,
      t(decision === 'ACTIVE' ? 'transportPermit.msg.approved' : 'transportPermit.msg.rejected', {
        ref: item.permitId,
      }),
    );
  }

  async function dispatch(item: TransportPermit) {
    setMessage('');
    const updated = await dispatchTransportPermitTrip(item.id, actor);
    saved(
      updated,
      item.scope === 'PER_CONSIGNMENT'
        ? t('transportPermit.msg.dispatchedBatch', {
            n: updated.completedTripsCount ?? 0,
            total: updated.scheduledTripsCount ?? 0,
            ref: item.permitId,
          })
        : t('transportPermit.msg.dispatched', { ref: item.permitId, trip: item.tripOrConsignmentRef }),
    );
  }

  function actionsFor(item: TransportPermit): RowMenuItem[] {
    const actions: RowMenuItem[] = [
      { label: t('common.view'), icon: 'eye', onSelect: () => setOpenId(item.id) },
      { label: t('transportPermit.deliveryNote'), icon: 'file', onSelect: () => setPopup({ kind: 'print', item }) },
    ];
    if (canMove && canDispatch(item)) {
      actions.push({
        label: t(item.scope === 'PER_CONSIGNMENT' ? 'transportPermit.dispatchNext' : 'transportPermit.dispatch'),
        icon: 'truck',
        onSelect: () => void dispatch(item),
      });
    }
    if (canEdit && isEditable(item.status)) {
      actions.push({ label: t('common.edit'), icon: 'edit', onSelect: () => setForm(item.id) });
    }
    if (canEdit && !isEditable(item.status)) {
      actions.push({
        label: t('transportPermit.adjust'),
        icon: 'edit',
        onSelect: () => setPopup({ kind: 'adjust', item }),
      });
    }
    if (canApprove && item.status === 'PENDING') {
      actions.push(
        { label: t('common.approve'), icon: 'check', onSelect: () => setPopup({ kind: 'approve', item }) },
        {
          label: t('common.reject'),
          icon: 'blocked',
          danger: true,
          onSelect: () => setPopup({ kind: 'reject', item }),
        },
      );
    }
    return actions;
  }

  const counts = useMemo(() => {
    const live = items.filter((p) => p.status === 'ACTIVE' || p.status === 'IN_TRANSIT');
    return {
      active: live.length,
      perTrip: live.filter((p) => p.scope === 'PER_TRIP').length,
      perConsignment: live.filter((p) => p.scope === 'PER_CONSIGNMENT').length,
      pending: items.filter((p) => p.status === 'PENDING').length,
      expiring: items.filter(expiresSoon).length,
      blocked: items.filter(isBlocked).length,
      volume: live.reduce((sum, p) => sum + p.volumeM3, 0),
      logs: live.reduce((sum, p) => sum + p.qrLogCount, 0),
    };
  }, [items]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((p) => {
        if (quick === 'ACTIVE' && p.status !== 'ACTIVE' && p.status !== 'IN_TRANSIT') return false;
        if (quick === 'PENDING' && p.status !== 'PENDING') return false;
        if (quick === 'EXPIRING' && !expiresSoon(p)) return false;
        if (quick === 'BLOCKED' && !isBlocked(p)) return false;
        if (scope && p.scope !== scope) return false;
        if (parent && p.parentFellingPermit !== parent) return false;
        if (status && p.status !== status) return false;
        if (!q) return true;
        return [
          p.permitId,
          p.tripOrConsignmentRef,
          p.deliveryNoteRef,
          p.parentFellingPermit,
          p.vehicleAndRoute,
          p.driverName ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [items, quick, scope, parent, status, search]);

  const activeFilters = [quick, scope, parent, status, search.trim()].filter(Boolean).length;
  const clearFilters = () => {
    setQuick('');
    setScope('');
    setParent('');
    setStatus('');
    setSearch('');
  };
  const toggleQuick = (q: Quick) => setQuick((cur) => (cur === q ? '' : q));

  const nextNumber = (pattern: RegExp, prefix: string, floor: number) => {
    const max = items.reduce((m, i) => {
      const n = Number(pattern.exec(i.permitId + ' ' + i.deliveryNoteRef)?.[1] ?? 0);
      return Math.max(m, n);
    }, floor);
    return `${prefix}-${year}-${String(max + 1).padStart(3, '0')}`;
  };
  const nextPermitNumber = nextNumber(new RegExp(`TP-${year}-(\\d+)`), 'TP', 0);
  const nextDeliveryNoteNumber = nextNumber(new RegExp(`DN-${year}-(\\d+)`), 'DN', 0);

  function exportCsv() {
    downloadCsv(
      'transport-permits',
      [
        t('transportPermit.col.permit'),
        t('transportPermit.col.deliveryNote'),
        t('transportPermit.col.scope'),
        t('transportPermit.col.trip'),
        t('transportPermit.col.parent'),
        t('transportPermit.col.vehicle'),
        t('transportPermit.col.driver'),
        t('transportPermit.col.volume'),
        t('transportPermit.col.logs'),
        t('transportPermit.col.status'),
        t('transportPermit.col.issued'),
        t('transportPermit.col.expires'),
      ],
      rows.map((p) => [
        p.permitId,
        p.deliveryNoteRef,
        scopeLabel(p.scope),
        p.tripOrConsignmentRef,
        p.parentFellingPermit,
        p.vehicleAndRoute,
        p.driverName ?? '',
        p.volumeM3,
        p.qrLogCount,
        statusLabel(p.status),
        formatDate(p.issuedDate, locale),
        formatDate(p.expiryDate, locale),
      ]),
    );
  }

  const openForm = () => {
    setMessage('');
    setForm('new');
  };

  return (
    <PageBody>
      <PageHeader
        title={t('transportPermit.title')}
        description={t('transportPermit.description')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={openForm}>
              {t('transportPermit.record')}
            </Button>
          )
        }
      />

      <div className={styles.stack}>
        {message && (
          <div aria-live="polite">
            <Callout tone="ok">{message}</Callout>
          </div>
        )}
        {error != null && <Callout tone="crit">{t('common.loadError')}</Callout>}

        <StatTiles
          label={t('ui.summary')}
          tiles={[
            {
              id: 'active',
              icon: 'truck',
              label: t('transportPermit.kpi.active'),
              value: counts.active,
              hint: t('transportPermit.kpi.activeHint', { trip: counts.perTrip, batch: counts.perConsignment }),
              tone: 'ok',
              onClick: () => toggleQuick('ACTIVE'),
              active: quick === 'ACTIVE',
            },
            {
              id: 'pending',
              icon: 'clipboard',
              label: t('transportPermit.kpi.pending'),
              value: counts.pending,
              hint: t('transportPermit.kpi.pendingHint'),
              tone: counts.pending > 0 ? 'warn' : 'neutral',
              onClick: () => toggleQuick('PENDING'),
              active: quick === 'PENDING',
            },
            {
              id: 'expiring',
              icon: 'clock',
              label: t('transportPermit.kpi.expiring'),
              value: counts.expiring,
              hint: t('transportPermit.kpi.expiringHint'),
              tone: counts.expiring > 0 ? 'warn' : 'ok',
              onClick: () => toggleQuick('EXPIRING'),
              active: quick === 'EXPIRING',
            },
            {
              id: 'volume',
              icon: 'box',
              label: t('transportPermit.kpi.volume'),
              value: m3(counts.volume),
              hint: t('transportPermit.kpi.volumeHint', { n: counts.logs }),
            },
            {
              id: 'blocked',
              icon: 'blocked',
              label: t('transportPermit.kpi.blocked'),
              value: counts.blocked,
              hint: t('transportPermit.kpi.blockedHint'),
              tone: counts.blocked > 0 ? 'crit' : 'ok',
              onClick: () => toggleQuick('BLOCKED'),
              active: quick === 'BLOCKED',
            },
          ]}
        />

        <FilterBar
          search={{
            label: t('common.search'),
            value: search,
            onChange: setSearch,
            placeholder: t('transportPermit.searchHint'),
          }}
          activeCount={activeFilters}
          onClear={activeFilters ? clearFilters : undefined}
          summary={t('ui.showing', { count: rows.length, total: items.length })}
          actions={
            <Button variant="secondary" size="sm" leftIcon={<Icon name="download" />} onClick={exportCsv}>
              {t('ui.exportCsv')}
            </Button>
          }
        >
          <SelectField
            label={t('transportPermit.col.scope')}
            value={scope}
            onChange={(e) => setScope(e.target.value as PermitScope | '')}
            options={[
              { value: '', label: t('common.all') },
              ...SCOPES.map((s) => ({ value: s, label: scopeLabel(s) })),
            ]}
          />
          <SelectField
            label={t('transportPermit.col.parent')}
            value={parent}
            onChange={(e) => setParent(e.target.value)}
            options={[
              { value: '', label: t('common.all') },
              ...options.parentPermits.map((p) => ({ value: p.value, label: `${p.value} · ${p.siteName}` })),
            ]}
          />
          <SelectField
            label={t('transportPermit.col.status')}
            value={status}
            onChange={(e) => setStatus(e.target.value as TransportPermitStatus | '')}
            options={[
              { value: '', label: t('common.all') },
              ...STATUSES.map((s) => ({ value: s, label: statusLabel(s) })),
            ]}
          />
        </FilterBar>

        {loading ? (
          <p role="status">{t('common.loading')}</p>
        ) : rows.length === 0 ? (
          <EmptyState
            icon="truck"
            title={items.length === 0 ? t('transportPermit.emptyTitle') : t('ui.noMatch')}
            text={items.length === 0 ? t('transportPermit.emptyText') : t('ui.noMatchHint')}
            action={
              activeFilters > 0 ? (
                <Button variant="secondary" onClick={clearFilters}>
                  {t('ui.clearFilters')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <DataTable caption={t('transportPermit.title')} minWidth={1000}>
            <thead>
              <tr>
                <th scope="col">{t('transportPermit.col.permit')}</th>
                <th scope="col">{t('transportPermit.col.scope')}</th>
                <th scope="col">{t('transportPermit.col.parent')}</th>
                <th scope="col">{t('transportPermit.col.vehicle')}</th>
                <th scope="col" className={tableStyles.num}>
                  {t('transportPermit.col.volume')}
                </th>
                <th scope="col">{t('transportPermit.col.expires')}</th>
                <th scope="col">{t('transportPermit.col.status')}</th>
                <th scope="col" className={tableStyles.actions}>
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const parentInfo = options.parentPermits.find((f) => f.value === p.parentFellingPermit);
                const trips = p.scheduledTripsCount ?? 1;
                const done = p.completedTripsCount ?? 0;
                const blocked = isBlocked(p);
                const soon = expiresSoon(p);
                return (
                  <tr key={p.id} className={blocked ? tableStyles.rowCrit : soon ? tableStyles.rowWarn : undefined}>
                    <td>
                      <button type="button" className={styles.ref} onClick={() => setOpenId(p.id)}>
                        {p.permitId}
                      </button>
                      <span className={`${styles.sub} ${styles.mono}`}>{p.deliveryNoteRef}</span>
                    </td>
                    <td>
                      <span>{scopeLabel(p.scope)}</span>
                      <span className={`${styles.sub} ${styles.mono}`}>{p.tripOrConsignmentRef}</span>
                      {p.scope === 'PER_CONSIGNMENT' ? (
                        <div className={styles.tripMeter}>
                          <Meter
                            value={done}
                            max={trips}
                            warnAt={101}
                            critAt={101}
                            label={t('transportPermit.tripsLabel', { ref: p.permitId })}
                            valueText={t('transportPermit.tripsDone', { n: done, total: trips })}
                          />
                        </div>
                      ) : (
                        <span className={styles.sub}>{t('transportPermit.logsCount', { n: p.qrLogCount })}</span>
                      )}
                    </td>
                    <td>
                      <span className={styles.mono}>{p.parentFellingPermit}</span>
                      {parentInfo && <span className={styles.sub}>{parentInfo.siteName}</span>}
                    </td>
                    <td>
                      <span>{p.vehicleAndRoute}</span>
                      {p.driverName && (
                        <span className={styles.sub}>{t('transportPermit.driverIs', { name: p.driverName })}</span>
                      )}
                    </td>
                    <td className={`${tableStyles.num} ${styles.mono}`}>{m3(p.volumeM3)}</td>
                    <td>
                      <span>{formatDate(p.expiryDate, locale)}</span>
                      {soon && (
                        <span className={styles.subWarn}>
                          {t('transportPermit.hoursLeft', { n: p.expiresInHours ?? 0 })}
                        </span>
                      )}
                    </td>
                    <td>
                      <Badge tone={PERMIT_STATUS_TONE[p.status]}>{statusLabel(p.status)}</Badge>
                    </td>
                    <td className={tableStyles.actions}>
                      <RowMenu label={t('common.moreActions', { name: p.permitId })} items={actionsFor(p)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        )}

        <p className={styles.ruleNote}>
          <Icon name="info" size={16} />
          {t('transportPermit.ruleNote')}
        </p>
      </div>

      {/* Wait for the list, so the next permit and delivery note numbers are right. */}
      {!loading && form !== null && (form === 'new' || editing) && (
        <RecordTransportPermitDialog
          key={form}
          permit={editing ?? undefined}
          actorName={actor}
          canIssue={canApprove}
          options={options}
          nextPermitNumber={nextPermitNumber}
          nextDeliveryNoteNumber={nextDeliveryNoteNumber}
          onClose={() => setForm(null)}
          onSaved={(item, { created, draft }) =>
            saved(
              item,
              draft
                ? t('transportPermit.msg.draftSaved', { ref: item.permitId })
                : created
                  ? t('transportPermit.msg.created', {
                      ref: item.permitId,
                      status: statusLabel(item.status),
                      dn: item.deliveryNoteRef,
                    })
                  : t('transportPermit.msg.updated', { ref: item.permitId }),
            )
          }
        />
      )}

      {viewing && !popup && form === null && (
        <TransportPermitDetailDialog
          permit={viewing}
          onClose={() => setOpenId(null)}
          onPrintDeliveryNote={() => setPopup({ kind: 'print', item: viewing })}
          onDispatchTrip={canMove ? () => void dispatch(viewing) : undefined}
          onEdit={canEdit ? () => setForm(viewing.id, { replace: true }) : undefined}
          onAdjust={canEdit ? () => setPopup({ kind: 'adjust', item: viewing }) : undefined}
          onApprove={canApprove ? () => setPopup({ kind: 'approve', item: viewing }) : undefined}
          onReject={canApprove ? () => setPopup({ kind: 'reject', item: viewing }) : undefined}
        />
      )}

      {popup?.kind === 'print' && <DeliveryNotePreviewDialog permit={popup.item} onClose={() => setPopup(null)} />}

      {popup?.kind === 'approve' && (
        <ConfirmDialog
          open
          onClose={() => setPopup(null)}
          title={t('transportPermit.approveTitle', { ref: popup.item.permitId })}
          description={t('transportPermit.approveText')}
          confirmLabel={t('common.approve')}
          reason={{ label: t('common.reason'), hint: t('transportPermit.optional') }}
          onConfirm={(reason) => decide(popup.item, 'ACTIVE', reason)}
        />
      )}

      {popup?.kind === 'reject' && (
        <ConfirmDialog
          open
          onClose={() => setPopup(null)}
          title={t('transportPermit.rejectTitle', { ref: popup.item.permitId })}
          description={t('transportPermit.rejectText')}
          confirmLabel={t('common.reject')}
          tone="danger"
          reason={{ label: t('common.reason'), required: true }}
          onConfirm={(reason) => decide(popup.item, 'REJECTED', reason)}
        />
      )}

      {popup?.kind === 'adjust' && (
        <LogAdjustmentDialog
          permit={popup.item}
          actorName={actor}
          onClose={() => setPopup(null)}
          onSaved={(updated) => {
            saved(updated, t('transportPermit.msg.adjusted', { ref: updated.permitId }));
            setPopup(null);
          }}
        />
      )}
    </PageBody>
  );
}
