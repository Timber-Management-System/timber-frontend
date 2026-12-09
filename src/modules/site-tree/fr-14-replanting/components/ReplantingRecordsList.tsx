'use client';

/**
 * FR-14 · Replanting. One record per planting job on a lot, with the team, the supervisor and the
 * survival check, next to how many trees were felled on that lot (FR-16). Never deleted (BR-09):
 * a job that will not happen is cancelled with a reason.
 * The open record and the form are in the address (?record=…, ?form=new|<id>) for the Back button.
 */
import { useMemo, useState } from 'react';

import { FELLING_TEAMS } from '@/modules/felling/fr-15-work-orders';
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
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { cancelReplantingRecord } from '../api/replanting.api';
import { useReplantingRecords } from '../hooks/useReplantingRecords';
import { REASON_MIN, survivalRate } from '../schemas/replanting.schema';
import type { ReplantingRecord, ReplantingStatus } from '../types/replanting.types';

import styles from './Replanting.module.css';
import { ReplantingFormDialog } from './ReplantingFormDialog';
import { ReplantingRecordDetails } from './ReplantingRecordDetails';
import { REPLANT_STATUSES, STATUS_ICON, STATUS_TONE, SURVIVAL_WARN } from './status';

const AREA: Area = 'trees-felling';

export function ReplantingRecordsList() {
  const t = useT();
  const locale = useLocale();
  const { user } = useSession();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const { items, felled, loading, error, reload } = useReplantingRecords();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<ReplantingStatus | ''>('');
  const [lot, setLot] = useState('');
  const [species, setSpecies] = useState('');
  const [team, setTeam] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [message, setMessage] = useState('');
  const [cancelling, setCancelling] = useState<ReplantingRecord | null>(null);
  const [openId, setOpenId] = useUrlParam('record');
  const [form, setForm] = useUrlParam('form');

  const options = useMemo(() => {
    const unique = (list: string[]) => [...new Set(list.filter(Boolean))].sort();
    return { lots: unique(items.map((r) => r.siteLot)), species: unique(items.map((r) => r.species)) };
  }, [items]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (r) =>
        (!q ||
          `${r.recordId} ${r.siteLot} ${r.species} ${r.teamName} ${r.supervisor} ${r.notes}`
            .toLowerCase()
            .includes(q)) &&
        (!status || r.status === status) &&
        (!lot || r.siteLot === lot) &&
        (!species || r.species === species) &&
        (!team || r.teamId === team) &&
        (!from || r.plantingDate >= from) &&
        (!to || r.plantingDate <= to),
    );
  }, [items, search, status, lot, species, team, from, to]);

  const activeCount = [status, lot, species, team, from, to].filter(Boolean).length;
  const filtered = activeCount > 0 || search.trim() !== '';
  const rangeError = from && to && from > to ? t('replanting.error.range') : undefined;
  function clearFilters() {
    setSearch('');
    setStatus('');
    setLot('');
    setSpecies('');
    setTeam('');
    setFrom('');
    setTo('');
  }

  // Planted (or planned) per lot, not counting cancelled jobs.
  const plantedPerLot = useMemo(() => {
    const out: Record<string, number> = {};
    for (const r of items) if (r.status !== 'CANCELLED') out[r.siteLotId] = (out[r.siteLotId] ?? 0) + r.treeCount;
    return out;
  }, [items]);

  const done = items.filter((r) => r.status === 'COMPLETED');
  const plantedTotal = done.reduce((sum, r) => sum + r.treeCount, 0);
  const checked = done.filter((r) => r.survivingCount !== null);
  const survivalAll = checked.length
    ? Math.round(
        (checked.reduce((s, r) => s + (r.survivingCount ?? 0), 0) / checked.reduce((s, r) => s + r.treeCount, 0)) * 100,
      )
    : null;
  const felledTotal = Object.values(felled).reduce((s, n) => s + n, 0);
  const count = (st: ReplantingStatus) => items.filter((r) => r.status === st).length;
  const shownTrees = rows.filter((r) => r.status !== 'CANCELLED').reduce((s, r) => s + r.treeCount, 0);

  const openRecord = openId ? items.find((r) => r.id === openId) : undefined;
  const editRecord = form && form !== 'new' ? items.find((r) => r.id === form) : undefined;

  function actionsFor(r: ReplantingRecord): RowMenuItem[] {
    const actions: RowMenuItem[] = [{ label: t('common.view'), icon: 'eye', onSelect: () => setOpenId(r.id) }];
    if (r.status === 'CANCELLED' || !canEdit) return actions;
    actions.push({
      label: r.status === 'COMPLETED' ? t('replanting.recordSurvival') : t('common.edit'),
      icon: 'edit',
      onSelect: () => setForm(r.id),
    });
    if (r.status !== 'COMPLETED') {
      actions.push({ label: t('replanting.cancel'), icon: 'blocked', danger: true, onSelect: () => setCancelling(r) });
    }
    return actions;
  }

  function exportCsv() {
    const file = downloadCsv(
      'replanting',
      [
        t('replanting.fields.recordId'),
        t('replanting.fields.plantingDate'),
        t('replanting.fields.site'),
        t('replanting.fields.species'),
        t('replanting.fields.treeCount'),
        t('replanting.fields.survivingCount'),
        t('replanting.col.survival'),
        t('replanting.fields.lastCheckDate'),
        t('replanting.fields.responsibleTeam'),
        t('replanting.fields.supervisor'),
        t('replanting.fields.status'),
        t('replanting.col.addedBy'),
      ],
      rows.map((r) => {
        const rate = survivalRate(r);
        return [
          r.recordId,
          r.plantingDate,
          r.siteLot,
          r.species,
          r.treeCount,
          r.survivingCount ?? '',
          rate === null ? '' : `${rate}%`,
          r.lastCheckDate ?? '',
          r.teamName,
          r.supervisor,
          t(`replanting.status.${r.status}`),
          r.createdBy,
        ];
      }),
    );
    setMessage(t('ui.downloaded', { file }));
  }

  return (
    <PageBody>
      <PageHeader
        title={t('replanting.title')}
        description={t('replanting.description')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => setForm('new')}>
              {t('replanting.add')}
            </Button>
          )
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <StatTiles
        label={t('replanting.tilesLabel')}
        tiles={[
          {
            id: 'planted',
            label: t('replanting.tile.planted'),
            value: plantedTotal,
            icon: 'tree',
            tone: 'ok',
            hint: t('replanting.tile.plantedHint', { felled: felledTotal }),
          },
          {
            id: 'survival',
            label: t('replanting.tile.survival'),
            value: survivalAll === null ? '—' : `${survivalAll}%`,
            icon: 'check',
            tone: survivalAll !== null && survivalAll < SURVIVAL_WARN ? 'warn' : undefined,
            hint: t('replanting.tile.survivalHint', { count: checked.length }),
          },
          ...(['PLANNED', 'IN_PROGRESS'] as const).map((st) => ({
            id: st,
            label: t(`replanting.status.${st}`),
            value: count(st),
            icon: STATUS_ICON[st],
            hint: t(`replanting.tile.${st}`),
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
          placeholder: t('replanting.searchPlaceholder'),
        }}
        activeCount={activeCount}
        onClear={filtered ? clearFilters : undefined}
        summary={t('replanting.showing', { count: rows.length, total: items.length, trees: shownTrees })}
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
          label={t('replanting.fields.status')}
          value={status}
          onChange={(e) => setStatus(e.target.value as ReplantingStatus | '')}
          placeholder={t('common.all')}
          options={REPLANT_STATUSES.map((s) => ({ value: s, label: t(`replanting.status.${s}`) }))}
        />
        <SelectField
          label={t('replanting.fields.site')}
          value={lot}
          onChange={(e) => setLot(e.target.value)}
          placeholder={t('common.all')}
          options={options.lots.map((v) => ({ value: v, label: v }))}
        />
        <SelectField
          label={t('replanting.fields.species')}
          value={species}
          onChange={(e) => setSpecies(e.target.value)}
          placeholder={t('common.all')}
          options={options.species.map((v) => ({ value: v, label: v }))}
        />
        <SelectField
          label={t('replanting.fields.responsibleTeam')}
          value={team}
          onChange={(e) => setTeam(e.target.value)}
          placeholder={t('common.all')}
          options={FELLING_TEAMS.map((x) => ({ value: x.id, label: x.name }))}
        />
        <TextField
          label={t('replanting.filter.from')}
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <TextField
          label={t('replanting.filter.to')}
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
          caption={t('replanting.title')}
          minWidth={900}
          empty={
            <EmptyState
              icon="tree"
              title={filtered ? t('ui.noMatch') : t('replanting.empty')}
              text={filtered ? t('ui.noMatchHint') : t('replanting.emptyHint')}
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
              <th scope="col">{t('replanting.fields.recordId')}</th>
              <th scope="col">{t('replanting.fields.site')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('replanting.fields.treeCount')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('replanting.col.survival')}
              </th>
              <th scope="col">{t('replanting.fields.responsibleTeam')}</th>
              <th scope="col">{t('replanting.fields.status')}</th>
              <th scope="col" className={tableStyles.actions}>
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const rate = survivalRate(r);
              return (
                <tr key={r.id} className={r.status === 'CANCELLED' ? styles.rowCancelled : undefined}>
                  <td>
                    <button type="button" className={tableStyles.ref} onClick={() => setOpenId(r.id)}>
                      {r.recordId}
                    </button>
                    <span className={tableStyles.sub}>{formatDate(r.plantingDate, locale)}</span>
                  </td>
                  <td>
                    {r.siteLot}
                    <span className={tableStyles.sub}>{r.species}</span>
                  </td>
                  <td className={tableStyles.num}>
                    {r.treeCount}
                    <span className={tableStyles.sub}>
                      {t('replanting.felledHere', { count: felled[r.siteLotId] ?? 0 })}
                    </span>
                  </td>
                  <td className={tableStyles.num}>
                    {rate === null ? (
                      <span className={styles.muted}>
                        {r.status === 'COMPLETED' ? t('replanting.notChecked') : '—'}
                      </span>
                    ) : (
                      <Badge tone={rate < SURVIVAL_WARN ? 'warn' : 'ok'}>{`${rate}%`}</Badge>
                    )}
                    {r.lastCheckDate && <span className={tableStyles.sub}>{formatDate(r.lastCheckDate, locale)}</span>}
                  </td>
                  <td>
                    {r.teamName}
                    <span className={tableStyles.sub}>{t('replanting.supervisorIs', { name: r.supervisor })}</span>
                  </td>
                  <td>
                    <Badge tone={STATUS_TONE[r.status]}>{t(`replanting.status.${r.status}`)}</Badge>
                  </td>
                  <td className={tableStyles.actions}>
                    <RowMenu label={t('common.moreActions', { name: r.recordId })} items={actionsFor(r)} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}

      {!loading &&
        (form === 'new' ? canCreate : Boolean(editRecord && canEdit && editRecord.status !== 'CANCELLED')) && (
          <ReplantingFormDialog
            item={editRecord}
            felled={felled}
            planted={plantedPerLot}
            onClose={() => setForm(null)}
            onSaved={(saved, created) => {
              reload();
              setMessage(t(created ? 'replanting.done.created' : 'replanting.done.updated', { id: saved.recordId }));
            }}
          />
        )}
      {openRecord && !form && (
        <ReplantingRecordDetails
          record={openRecord}
          felledOnLot={felled[openRecord.siteLotId] ?? 0}
          onClose={() => setOpenId(null)}
          onEdit={canEdit && openRecord.status !== 'CANCELLED' ? () => setForm(openRecord.id) : undefined}
        />
      )}
      <ConfirmDialog
        open={cancelling !== null}
        onClose={() => setCancelling(null)}
        onConfirm={async (reason) => {
          if (!cancelling) return;
          if (reason.trim().length < REASON_MIN) throw new Error('REASON');
          const saved = await cancelReplantingRecord(cancelling.id, reason, user?.fullName ?? '');
          reload();
          setMessage(t('replanting.done.cancelled', { id: saved.recordId }));
        }}
        title={cancelling ? t('replanting.confirmCancel.title', { id: cancelling.recordId }) : ''}
        description={t('replanting.confirmCancel.text')}
        confirmLabel={t('replanting.cancel')}
        tone="danger"
        reason={{
          label: t('replanting.fields.reason'),
          required: true,
          hint: t('replanting.form.reasonHint', { min: REASON_MIN }),
        }}
        errorText={t('replanting.error.reason', { min: REASON_MIN })}
      />
    </PageBody>
  );
}
