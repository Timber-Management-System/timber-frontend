'use client';

/**
 * FR-16 · Felled trees. One record per tree cut down: which approved tree (FR-11/12), on which lot
 * and permit, by which team and coordinator, its measured size and volume (taken from the FR-06
 * quota), and who recorded it. Correct with a reason or void; never delete (BR-09).
 * The open record and the form are in the address (?record=…, ?form=new|<id>, &workOrder=…) so the
 * browser Back button closes them and FR-15 can open the form for a work order.
 */
import { useRouter } from 'next/navigation';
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
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { TextField } from '@/shared/components/ui/TextField';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { FelledTreeError, voidFelledTree } from '../api/felled-trees.api';
import { useFelledTrees } from '../hooks/useFelledTrees';
import { REASON_MIN } from '../schemas/felled-trees.schema';
import type { FelledTree, FelledTreeStatus } from '../types/felled-trees.types';

import { FelledTreeDetailsDialog } from './FelledTreeDetailsDialog';
import { FelledTreeFormDialog } from './FelledTreeFormDialog';
import styles from './FelledTrees.module.css';
import { FELLED_STATUSES, m3, STATUS_ICON, STATUS_TONE } from './status';

const AREA: Area = 'trees-felling';

export function FelledTreesPage() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { user } = useSession();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const { items, loading, error, reload } = useFelledTrees();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<FelledTreeStatus | ''>('');
  const [site, setSite] = useState('');
  const [team, setTeam] = useState('');
  const [species, setSpecies] = useState('');
  const [coordinator, setCoordinator] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [voiding, setVoiding] = useState<FelledTree | null>(null);
  const [voidError, setVoidError] = useState('');
  const [openId, setOpenId] = useUrlParam('record');
  const [form, setForm] = useUrlParam('form');
  const [workOrder] = useUrlParam('workOrder');

  const options = useMemo(() => {
    const unique = (list: string[]) => [...new Set(list.filter(Boolean))].sort();
    return {
      sites: unique(items.map((r) => r.siteLot)),
      species: unique(items.map((r) => r.species)),
      coordinators: unique(items.map((r) => r.coordinator)),
      // The teams that felled the listed trees, so the filter matches the records in both mock and real mode.
      teams: [...new Map(items.filter((r) => r.teamId).map((r) => [r.teamId, r.fellingTeam || r.teamId])).entries()]
        .map(([value, label]) => ({ value, label }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    };
  }, [items]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (r) =>
        (!q ||
          `${r.recordId} ${r.treeId} ${r.species} ${r.siteLot} ${r.permitId} ${r.workOrderRef ?? ''} ${r.fellingTeam} ${r.coordinator} ${r.recordedBy}`
            .toLowerCase()
            .includes(q)) &&
        (!status || r.status === status) &&
        (!site || r.siteLot === site) &&
        (!team || r.teamId === team) &&
        (!species || r.species === species) &&
        (!coordinator || r.coordinator === coordinator) &&
        (!from || r.fellingDate >= from) &&
        (!to || r.fellingDate <= to),
    );
  }, [items, search, status, site, team, species, coordinator, from, to]);

  const activeCount = [status, site, team, species, coordinator, from, to].filter(Boolean).length;
  const filtered = activeCount > 0 || search.trim() !== '';
  const rangeError = from && to && from > to ? t('workOrders.error.range') : undefined;
  function clearFilters() {
    setSearch('');
    setStatus('');
    setSite('');
    setTeam('');
    setSpecies('');
    setCoordinator('');
    setFrom('');
    setTo('');
  }

  const live = items.filter((r) => r.status !== 'VOIDED');
  const totalVolume = live.reduce((sum, r) => sum + r.volumeM3, 0);
  const shownVolume = rows.filter((r) => r.status !== 'VOIDED').reduce((sum, r) => sum + r.volumeM3, 0);
  const count = (st: FelledTreeStatus) => items.filter((r) => r.status === st).length;
  const openRecord = openId ? items.find((r) => r.id === openId) : undefined;
  const editRecord = form && form !== 'new' ? items.find((r) => r.id === form) : undefined;
  const me = user?.fullName ?? '';
  // FR-17: a tree still waiting for its logs opens the "Tag logs" form for it; otherwise its logs.
  const logsHref = (r: FelledTree) =>
    `/felling/log-tags?tree=${encodeURIComponent(r.treeId)}${r.status === 'PENDING_LOGS' ? '&tag=new' : ''}`;

  function actionsFor(r: FelledTree): RowMenuItem[] {
    const actions: RowMenuItem[] = [{ label: t('common.view'), icon: 'eye', onSelect: () => setOpenId(r.id) }];
    if (r.status === 'VOIDED') return actions;
    if (canEdit) actions.push({ label: t('felledTrees.correct'), icon: 'edit', onSelect: () => setForm(r.id) });
    actions.push({ label: t('felledTrees.manageLogs'), icon: 'box', onSelect: () => router.push(logsHref(r)) });
    if (canEdit) {
      actions.push({ label: t('felledTrees.void'), icon: 'blocked', danger: true, onSelect: () => setVoiding(r) });
    }
    return actions;
  }

  function exportCsv() {
    const file = downloadCsv(
      'felled-trees',
      [
        t('felledTrees.col.record'),
        t('felledTrees.field.fellingDate'),
        t('felledTrees.field.tree'),
        t('felledTrees.col.species'),
        t('felledTrees.field.siteLot'),
        t('felledTrees.col.permit'),
        t('felledTrees.field.workOrder'),
        t('felledTrees.field.team'),
        t('felledTrees.field.coordinator'),
        t('felledTrees.field.length'),
        t('felledTrees.field.diameter'),
        t('felledTrees.col.volume'),
        t('felledTrees.field.logs'),
        t('felledTrees.col.status'),
        t('felledTrees.col.recordedBy'),
        t('felledTrees.col.recordedAt'),
      ],
      rows.map((r) => [
        r.recordId,
        r.fellingDate,
        r.treeId,
        r.species,
        r.siteLot,
        r.permitId,
        r.workOrderRef ?? '',
        r.fellingTeam,
        r.coordinator,
        r.actualLength,
        r.actualDiameter,
        r.volumeM3,
        r.logCount,
        t(`felledTrees.status.${r.status}`),
        r.recordedBy,
        formatDateTime(r.recordedAt, locale),
      ]),
    );
    setMessage(t('ui.downloaded', { file }));
  }

  return (
    <PageBody>
      <PageHeader
        title={t('felledTrees.title')}
        description={t('felledTrees.intro')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => setForm('new')}>
              {t('felledTrees.add')}
            </Button>
          )
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <StatTiles
        label={t('felledTrees.tilesLabel')}
        tiles={[
          {
            id: 'all',
            label: t('felledTrees.tile.all'),
            value: live.length,
            icon: 'axe',
            hint: t('felledTrees.tile.allHint', { volume: m3(totalVolume) }),
            active: status === '',
            onClick: () => setStatus(''),
          },
          ...FELLED_STATUSES.map((st) => ({
            id: st,
            label: t(`felledTrees.status.${st}`),
            value: count(st),
            icon: STATUS_ICON[st],
            tone: st === 'PENDING_LOGS' ? ('warn' as const) : st === 'LOGGED' ? ('ok' as const) : undefined,
            hint: t(`felledTrees.tile.${st}`),
            active: status === st,
            onClick: () => setStatus(status === st ? '' : st),
          })),
        ]}
      />

      <FilterBar
        search={{
          label: t('common.search'),
          value: search,
          onChange: setSearch,
          placeholder: t('felledTrees.searchPlaceholder'),
        }}
        activeCount={activeCount}
        onClear={filtered ? clearFilters : undefined}
        summary={t('felledTrees.showing', {
          count: rows.length,
          total: items.length,
          volume: m3(shownVolume),
        })}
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
          label={t('felledTrees.col.status')}
          value={status}
          onChange={(e) => setStatus(e.target.value as FelledTreeStatus | '')}
          placeholder={t('common.all')}
          options={FELLED_STATUSES.map((st) => ({ value: st, label: t(`felledTrees.status.${st}`) }))}
        />
        <SelectField
          label={t('felledTrees.field.siteLot')}
          value={site}
          onChange={(e) => setSite(e.target.value)}
          placeholder={t('common.all')}
          options={options.sites.map((s) => ({ value: s, label: s }))}
        />
        <SelectField
          label={t('felledTrees.col.species')}
          value={species}
          onChange={(e) => setSpecies(e.target.value)}
          placeholder={t('common.all')}
          options={options.species.map((s) => ({ value: s, label: s }))}
        />
        <SelectField
          label={t('felledTrees.field.team')}
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          placeholder={t('common.all')}
          options={options.teams}
        />
        <SelectField
          label={t('felledTrees.field.coordinator')}
          value={coordinator}
          onChange={(e) => setCoordinator(e.target.value)}
          placeholder={t('common.all')}
          options={options.coordinators.map((n) => ({ value: n, label: n }))}
        />
        <TextField
          label={t('felledTrees.filter.from')}
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <TextField
          label={t('felledTrees.filter.to')}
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
          caption={t('felledTrees.title')}
          minWidth={980}
          empty={
            <EmptyState
              icon="axe"
              title={filtered ? t('ui.noMatch') : t('felledTrees.empty')}
              text={filtered ? t('ui.noMatchHint') : t('felledTrees.emptyHint')}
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
              <th scope="col">{t('felledTrees.col.record')}</th>
              <th scope="col">{t('felledTrees.field.tree')}</th>
              <th scope="col">{t('felledTrees.field.siteLot')}</th>
              <th scope="col">{t('felledTrees.field.team')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('felledTrees.col.size')}
              </th>
              <th scope="col">{t('felledTrees.col.recordedBy')}</th>
              <th scope="col">{t('felledTrees.col.status')}</th>
              <th scope="col" className={tableStyles.actions}>
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={r.status === 'VOIDED' ? styles.rowVoided : undefined}>
                <td>
                  <button type="button" className={tableStyles.ref} onClick={() => setOpenId(r.id)}>
                    {r.recordId}
                  </button>
                  <span className={tableStyles.sub}>{formatDate(r.fellingDate, locale)}</span>
                </td>
                <td>
                  <span className={tableStyles.mono}>{r.treeId}</span>
                  <span className={tableStyles.sub}>{r.species}</span>
                </td>
                <td>
                  {r.siteLot}
                  <span className={[tableStyles.sub, tableStyles.mono].join(' ')}>
                    {r.permitId}
                    {r.workOrderRef && ` · ${r.workOrderRef}`}
                  </span>
                </td>
                <td>
                  {r.fellingTeam}
                  <span className={tableStyles.sub}>{t('felledTrees.coordinatorIs', { name: r.coordinator })}</span>
                </td>
                <td className={tableStyles.num}>
                  {t('felledTrees.sizeValue', { length: r.actualLength, diameter: r.actualDiameter })}
                  <span className={tableStyles.sub}>{t('felledTrees.volumeValue', { volume: m3(r.volumeM3) })}</span>
                </td>
                <td>
                  {r.recordedBy}
                  <span className={tableStyles.sub}>{formatDateTime(r.recordedAt, locale)}</span>
                </td>
                <td>
                  <Badge tone={STATUS_TONE[r.status]}>{t(`felledTrees.status.${r.status}`)}</Badge>
                </td>
                <td className={tableStyles.actions}>
                  <RowMenu label={t('common.moreActions', { name: r.recordId })} items={actionsFor(r)} />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      {!loading && (form === 'new' || (editRecord && editRecord.status !== 'VOIDED')) && (
        <FelledTreeFormDialog
          record={editRecord}
          initialWorkOrderId={workOrder ?? undefined}
          onClose={() => setForm(null)}
          onSaved={(saved, created) => {
            reload();
            setMessage(
              t(created ? 'felledTrees.done.created' : 'felledTrees.done.corrected', {
                id: saved.recordId,
                tree: saved.treeId,
              }),
            );
          }}
        />
      )}
      {openRecord && !form && (
        <FelledTreeDetailsDialog
          record={openRecord}
          onClose={() => setOpenId(null)}
          onCorrect={canEdit && openRecord.status !== 'VOIDED' ? () => setForm(openRecord.id) : undefined}
          onLogs={() => router.push(logsHref(openRecord))}
        />
      )}
      <ConfirmDialog
        open={voiding !== null}
        onClose={() => setVoiding(null)}
        onConfirm={async (reason) => {
          if (!voiding) return;
          setVoidError('');
          if (reason.trim().length < REASON_MIN) throw new Error('REASON');
          let saved;
          try {
            saved = await voidFelledTree(voiding.id, reason, me);
          } catch (error) {
            // e.g. HAS_LOGS: the tree still has tagged logs (FR-17).
            setVoidError(
              error instanceof FelledTreeError ? t(`felledTrees.failure.${error.code}`) : t('common.saveError'),
            );
            throw error;
          }
          reload();
          setMessage(t('felledTrees.done.voided', { id: saved.recordId, tree: saved.treeId }));
        }}
        title={voiding ? t('felledTrees.confirmVoid.title', { id: voiding.recordId }) : ''}
        description={voiding ? t('felledTrees.confirmVoid.text', { tree: voiding.treeId }) : undefined}
        confirmLabel={t('felledTrees.void')}
        tone="danger"
        reason={{
          label: t('felledTrees.field.reason'),
          required: true,
          hint: t('felledTrees.form.reasonHint', { min: REASON_MIN }),
        }}
        errorText={voidError || t('felledTrees.error.reason', { min: REASON_MIN })}
      />
    </PageBody>
  );
}
