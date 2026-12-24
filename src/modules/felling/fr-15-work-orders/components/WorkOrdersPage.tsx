'use client';

/**
 * FR-15 · Felling work orders. Plan which team fells which lot and when, with a coordinator who
 * answers for it; start, complete or cancel (with a reason) as the work goes. Nothing is deleted
 * (BR-09). The open order and the form are in the address (?order=…, ?form=new|<id>) so the
 * browser Back button closes them.
 */
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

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
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { TextField } from '@/shared/components/ui/TextField';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { USE_MOCK_API } from '@/shared/lib/api-client';
import { companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { directionsUrl, hasLocation } from '@/web-requirements/wr-06-map-view';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { changeWorkOrderStatus, listTeams, workOrderActionError } from '../api/work-orders.api';
import { useWorkOrders } from '../hooks/useWorkOrders';
import type { FellingTeam, FellingWorkOrder, WorkOrderStatus } from '../types/work-orders.types';

import { TeamsDialog } from './TeamsDialog';
import { isOpen, STATUS_ICON, STATUS_TONE, WORK_ORDER_STATUSES } from './status';
import { WorkOrderDetailsDialog } from './WorkOrderDetailsDialog';
import { WorkOrderFormDialog } from './WorkOrderFormDialog';
import styles from './WorkOrders.module.css';

const AREA: Area = 'trees-felling';
/** BR-09: same minimum as the backend. */
const CANCEL_REASON_MIN = 10;

type Decision = { kind: 'start' | 'complete' | 'cancel'; order: FellingWorkOrder } | null;

export function WorkOrdersPage() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { user } = useSession();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  /** Cancelling is a supervisor decision (approve right). */
  const canCancel = usePermission(AREA, 'A');
  const { items, loading, error, reload } = useWorkOrders();
  const [teamsOpen, setTeamsOpen] = useState(false);
  const [teamsVersion, setTeamsVersion] = useState(0);
  const today = companyToday();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<WorkOrderStatus | ''>('');
  const [team, setTeam] = useState('');
  const [coordinator, setCoordinator] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [teams, setTeams] = useState<FellingTeam[]>([]);

  useEffect(() => {
    let active = true;
    listTeams()
      .then((list) => {
        if (active) setTeams(list);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [teamsVersion]);
  const [decision, setDecision] = useState<Decision>(null);
  const [openId, setOpenId] = useUrlParam('order');
  const [form, setForm] = useUrlParam('form');

  const coordinators = useMemo(() => [...new Set(items.map((o) => o.coordinator))].sort(), [items]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (o) =>
        (!q ||
          `${o.workOrderId} ${o.siteLot} ${o.permitId} ${o.teamName} ${o.teamLeader} ${o.coordinator} ${o.createdBy}`
            .toLowerCase()
            .includes(q)) &&
        (!status || o.status === status) &&
        (!team || o.teamId === team) &&
        (!coordinator || o.coordinator === coordinator) &&
        (!from || o.scheduledDate >= from) &&
        (!to || o.scheduledDate <= to),
    );
  }, [items, search, status, team, coordinator, from, to]);

  const activeCount = [status, team, coordinator, from, to].filter(Boolean).length;
  const filtered = activeCount > 0 || search.trim() !== '';
  const rangeError = from && to && from > to ? t('workOrders.error.range') : undefined;
  function clearFilters() {
    setSearch('');
    setStatus('');
    setTeam('');
    setCoordinator('');
    setFrom('');
    setTo('');
  }

  const openOrder = openId ? items.find((o) => o.id === openId) : undefined;
  const editOrder = form && form !== 'new' ? items.find((o) => o.id === form) : undefined;
  const count = (st: WorkOrderStatus) => items.filter((o) => o.status === st).length;
  const me = user?.fullName ?? '';

  function actionsFor(o: FellingWorkOrder): RowMenuItem[] {
    const actions: RowMenuItem[] = [{ label: t('common.view'), icon: 'eye', onSelect: () => setOpenId(o.id) }];
    if (canEdit && isOpen(o.status)) {
      actions.push({ label: t('common.edit'), icon: 'edit', onSelect: () => setForm(o.id) });
      if (o.status === 'PLANNED') {
        actions.push({
          label: t('workOrders.start'),
          icon: 'axe',
          onSelect: () => setDecision({ kind: 'start', order: o }),
        });
      }
      if (o.status === 'IN_PROGRESS') {
        actions.push({
          label: t('workOrders.recordFelled'),
          icon: 'tree',
          onSelect: () => router.push(`/felling/felled-trees?form=new&workOrder=${encodeURIComponent(o.id)}`),
        });
        actions.push({
          label: t('workOrders.complete'),
          icon: 'check',
          onSelect: () => setDecision({ kind: 'complete', order: o }),
        });
      }
    }
    if (o.latitude !== undefined && o.longitude !== undefined && hasLocation(o.latitude, o.longitude)) {
      const { latitude, longitude } = o;
      actions.push({
        label: t('map.directions'),
        icon: 'mapPin',
        onSelect: () => window.open(directionsUrl(latitude, longitude), '_blank', 'noopener,noreferrer'),
      });
    }
    if (canCancel && isOpen(o.status)) {
      actions.push({
        label: t('workOrders.cancel'),
        icon: 'blocked',
        danger: true,
        onSelect: () => setDecision({ kind: 'cancel', order: o }),
      });
    }
    return actions;
  }

  async function decide(reason: string) {
    if (!decision) return;
    const next: Record<'start' | 'complete' | 'cancel', WorkOrderStatus> = {
      start: 'IN_PROGRESS',
      complete: 'COMPLETED',
      cancel: 'CANCELLED',
    };
    // Too short a reason keeps the dialog open; a refusal from the server closes it and is shown on the page.
    if (decision.kind === 'cancel' && reason.trim().length < CANCEL_REASON_MIN) throw new Error('REASON');
    setActionError('');
    try {
      const saved = await changeWorkOrderStatus(decision.order.id, next[decision.kind], me, reason.trim());
      setMessage(t(`workOrders.done.${decision.kind}`, { id: saved.workOrderId }));
    } catch (error) {
      setMessage('');
      setActionError(t(workOrderActionError(error), { min: CANCEL_REASON_MIN }));
    }
    reload();
  }

  function exportCsv() {
    const file = downloadCsv(
      'felling-work-orders',
      [
        t('workOrders.col.workOrder'),
        t('workOrders.field.scheduledDate'),
        t('workOrders.field.siteLot'),
        t('workOrders.col.permit'),
        t('workOrders.field.team'),
        t('workOrders.col.leader'),
        t('workOrders.field.coordinator'),
        t('workOrders.col.addedBy'),
        t('workOrders.field.targetTrees'),
        t('workOrders.field.equipment'),
        t('workOrders.col.status'),
      ],
      rows.map((o) => [
        o.workOrderId,
        o.scheduledDate,
        o.siteLot,
        o.permitId,
        o.teamName,
        o.teamLeader,
        o.coordinator,
        o.createdBy,
        o.targetTrees,
        o.equipment.map((e) => t(`workOrders.equipment.${e}`)).join('; '),
        t(`workOrders.status.${o.status}`),
      ]),
    );
    setMessage(t('ui.downloaded', { file }));
  }

  return (
    <PageBody>
      <PageHeader
        title={t('workOrders.title')}
        description={t('workOrders.intro')}
        actions={
          <>
            {canCancel && !USE_MOCK_API && (
              <Button variant="secondary" onClick={() => setTeamsOpen(true)}>
                {t('workOrders.teams.button')}
              </Button>
            )}
            {canCreate && (
              <Button leftIcon={<Icon name="plus" />} onClick={() => setForm('new')}>
                {t('workOrders.new')}
              </Button>
            )}
          </>
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
        {actionError && <Callout tone="crit">{actionError}</Callout>}
      </div>

      <StatTiles
        label={t('workOrders.tilesLabel')}
        tiles={WORK_ORDER_STATUSES.map((st) => ({
          id: st,
          label: t(`workOrders.status.${st}`),
          value: count(st),
          icon: STATUS_ICON[st],
          tone: st === 'IN_PROGRESS' ? 'warn' : st === 'COMPLETED' ? 'ok' : undefined,
          hint: t(`workOrders.tile.${st}`),
          active: status === st,
          onClick: () => setStatus(status === st ? '' : st),
        }))}
      />

      <FilterBar
        search={{
          label: t('common.search'),
          value: search,
          onChange: setSearch,
          placeholder: t('workOrders.searchPlaceholder'),
        }}
        activeCount={activeCount}
        onClear={filtered ? clearFilters : undefined}
        summary={t('ui.showing', { count: rows.length, total: items.length })}
        actions={
          <Button
            variant="secondary"
            leftIcon={<Icon name="download" />}
            onClick={exportCsv}
            disabled={rows.length === 0}
          >
            {t('ui.exportCsv')}
          </Button>
        }
      >
        <SelectField
          label={t('workOrders.col.status')}
          value={status}
          onChange={(e) => setStatus(e.target.value as WorkOrderStatus | '')}
          placeholder={t('common.all')}
          options={WORK_ORDER_STATUSES.map((st) => ({ value: st, label: t(`workOrders.status.${st}`) }))}
        />
        <SelectField
          label={t('workOrders.field.team')}
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          placeholder={t('common.all')}
          options={teams.map((x) => ({ value: x.id, label: x.name }))}
        />
        <SelectField
          label={t('workOrders.field.coordinator')}
          value={coordinator}
          onChange={(e) => setCoordinator(e.target.value)}
          placeholder={t('common.all')}
          options={coordinators.map((n) => ({ value: n, label: n }))}
        />
        <TextField
          label={t('workOrders.filter.from')}
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <TextField
          label={t('workOrders.filter.to')}
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          error={rangeError}
        />
      </FilterBar>

      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {loading ? (
        <p className={styles.loading}>{t('common.loading')}</p>
      ) : (
        <DataTable
          caption={t('workOrders.title')}
          minWidth={900}
          empty={
            <EmptyState
              icon="clipboard"
              title={filtered ? t('ui.noMatch') : t('workOrders.empty')}
              text={filtered ? t('ui.noMatchHint') : undefined}
              action={
                filtered ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    {t('ui.clearFilters')}
                  </Button>
                ) : undefined
              }
            />
          }
        >
          <thead>
            <tr>
              <th scope="col">{t('workOrders.col.workOrder')}</th>
              <th scope="col">{t('workOrders.field.siteLot')}</th>
              <th scope="col">{t('workOrders.field.team')}</th>
              <th scope="col">{t('workOrders.field.coordinator')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('workOrders.col.trees')}
              </th>
              <th scope="col">{t('workOrders.col.status')}</th>
              <th scope="col" className={tableStyles.actions}>
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((o) => {
              const late = o.status === 'PLANNED' && o.scheduledDate < today;
              return (
                <tr key={o.id} className={late ? tableStyles.rowWarn : undefined}>
                  <td>
                    <button type="button" className={tableStyles.ref} onClick={() => setOpenId(o.id)}>
                      {o.workOrderId}
                    </button>
                    <span className={tableStyles.sub}>
                      {formatDate(o.scheduledDate, locale)}
                      {late && ` · ${t('workOrders.late')}`}
                    </span>
                  </td>
                  <td>
                    {o.siteLot}
                    <span className={[tableStyles.sub, tableStyles.mono].join(' ')}>{o.permitId}</span>
                  </td>
                  <td>
                    {o.teamName}
                    <span className={tableStyles.sub}>{t('workOrders.leaderIs', { name: o.teamLeader })}</span>
                  </td>
                  <td>
                    {o.coordinator}
                    <span className={tableStyles.sub}>{t('workOrders.addedByShort', { name: o.createdBy })}</span>
                  </td>
                  <td className={tableStyles.num}>{o.targetTrees}</td>
                  <td>
                    <Badge tone={STATUS_TONE[o.status]}>{t(`workOrders.status.${o.status}`)}</Badge>
                  </td>
                  <td className={tableStyles.actions}>
                    <RowMenu label={t('common.moreActions', { name: o.workOrderId })} items={actionsFor(o)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}

      {!loading && (form === 'new' || editOrder) && (
        <WorkOrderFormDialog
          order={editOrder}
          onClose={() => setForm(null)}
          onSaved={(saved, created) => {
            reload();
            setMessage(t(created ? 'workOrders.done.created' : 'workOrders.done.updated', { id: saved.workOrderId }));
          }}
        />
      )}
      {openOrder && !form && (
        <WorkOrderDetailsDialog
          order={openOrder}
          onClose={() => setOpenId(null)}
          onEdit={canEdit && isOpen(openOrder.status) ? () => setForm(openOrder.id) : undefined}
        />
      )}
      <ConfirmDialog
        open={decision !== null}
        onClose={() => setDecision(null)}
        onConfirm={decide}
        title={decision ? t(`workOrders.confirm.${decision.kind}.title`, { id: decision.order.workOrderId }) : ''}
        description={
          decision ? t(`workOrders.confirm.${decision.kind}.text`, { site: decision.order.siteLot }) : undefined
        }
        confirmLabel={decision ? t(`workOrders.${decision.kind}`) : ''}
        tone={decision?.kind === 'cancel' ? 'danger' : 'primary'}
        reason={
          decision?.kind === 'cancel'
            ? {
                label: t('common.reason'),
                required: true,
                hint: t('workOrders.confirm.reasonHint', { min: CANCEL_REASON_MIN }),
              }
            : undefined
        }
      />
      {teamsOpen && <TeamsDialog onClose={() => setTeamsOpen(false)} onChanged={() => setTeamsVersion((v) => v + 1)} />}
    </PageBody>
  );
}
