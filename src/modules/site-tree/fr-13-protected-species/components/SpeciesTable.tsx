'use client';

/**
 * FR-13 · Protected species: the list BR-02 checks in FR-11 (survey) and FR-12 (approval).
 * Kept by the Compliance Officer and the Forestry Supervisor. Never deleted (BR-09): a species that
 * is no longer listed is set to "Delisted", and each change keeps who, when and why.
 * The open species and the form are in the address (?species=…, ?form=new|<id>) for the Back button.
 */
import { useMemo, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useSpecies } from '../hooks/useSpecies';
import type { SpeciesAuthority, SpeciesStatus } from '../types/species';

import { SpeciesDetailsDialog } from './SpeciesDetailsDialog';
import { SpeciesFormDialog } from './SpeciesFormDialog';
import styles from './Species.module.css';
import { AUTHORITIES, SPECIES_STATUSES, STATUS_ICON, STATUS_TONE } from './status';

export function SpeciesTable() {
  const t = useT();
  const locale = useLocale();
  // The legal list belongs to compliance; the forestry supervisor (approver) may keep it too.
  const canCompliance = usePermission('licences-permits', 'U');
  const canSupervise = usePermission('trees-felling', 'A');
  const canEdit = canCompliance || canSupervise;
  const { species, loading, error, reload } = useSpecies();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<SpeciesStatus | ''>('');
  const [authority, setAuthority] = useState<SpeciesAuthority | ''>('');
  const [message, setMessage] = useState('');
  const [openId, setOpenId] = useUrlParam('species');
  const [form, setForm] = useUrlParam('form');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return species.filter(
      (s) =>
        (!q || `${s.name} ${s.scientificName} ${s.reference}`.toLowerCase().includes(q)) &&
        (!status || s.status === status) &&
        (!authority || s.authority === authority),
    );
  }, [species, search, status, authority]);

  const activeCount = [status, authority].filter(Boolean).length;
  const filtered = activeCount > 0 || search.trim() !== '';
  function clearFilters() {
    setSearch('');
    setStatus('');
    setAuthority('');
  }

  const count = (st: SpeciesStatus) => species.filter((s) => s.status === st).length;
  const flagged = species.filter((s) => s.status !== 'DELISTED').reduce((sum, s) => sum + s.treesFlagged, 0);
  const openItem = openId ? species.find((s) => String(s.id) === openId) : undefined;
  const editItem = form && form !== 'new' ? species.find((s) => String(s.id) === form) : undefined;

  function actionsFor(id: number): RowMenuItem[] {
    const actions: RowMenuItem[] = [{ label: t('common.view'), icon: 'eye', onSelect: () => setOpenId(String(id)) }];
    if (canEdit) actions.push({ label: t('common.edit'), icon: 'edit', onSelect: () => setForm(String(id)) });
    return actions;
  }

  function exportCsv() {
    const file = downloadCsv(
      'protected-species',
      [
        t('speciesPage.col.name'),
        t('speciesPage.col.scientificName'),
        t('speciesPage.col.status'),
        t('speciesPage.col.authority'),
        t('speciesPage.field.reference'),
        t('speciesPage.col.treesFlagged'),
        t('speciesPage.col.updatedAt'),
        t('speciesPage.col.updatedBy'),
      ],
      rows.map((s) => [
        s.name,
        s.scientificName,
        t(`speciesPage.status.${s.status}`),
        t(`speciesPage.authority.${s.authority}`),
        s.reference,
        s.treesFlagged,
        s.updatedAt,
        s.updatedBy,
      ]),
    );
    setMessage(t('ui.downloaded', { file }));
  }

  return (
    <PageBody>
      <PageHeader
        title={t('speciesPage.title')}
        description={t('speciesPage.description')}
        actions={
          canEdit && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => setForm('new')}>
              {t('speciesPage.add')}
            </Button>
          )
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <div className={styles.banner}>
        <Callout tone="warn">{t('speciesPage.banner')}</Callout>
      </div>

      <StatTiles
        label={t('speciesPage.tilesLabel')}
        tiles={[
          ...SPECIES_STATUSES.map((st) => ({
            id: st,
            label: t(`speciesPage.status.${st}`),
            value: count(st),
            icon: STATUS_ICON[st],
            tone: st === 'PROTECTED' ? ('crit' as const) : st === 'RESTRICTED' ? ('warn' as const) : undefined,
            hint: t(`speciesPage.tile.${st}`),
            active: status === st,
            onClick: () => setStatus(status === st ? '' : st),
          })),
          {
            id: 'trees',
            label: t('speciesPage.tile.trees'),
            value: flagged,
            icon: 'tree' as const,
            hint: t('speciesPage.tile.treesHint'),
          },
        ]}
      />

      <FilterBar
        search={{
          label: t('common.search'),
          value: search,
          onChange: setSearch,
          placeholder: t('speciesPage.searchLabel'),
        }}
        activeCount={activeCount}
        onClear={filtered ? clearFilters : undefined}
        summary={t('speciesPage.showing', { count: rows.length, total: species.length })}
        actions={
          <div className={styles.exportAction}>
            <Button
              variant="primary"
              leftIcon={<Icon name="download" />}
              onClick={exportCsv}
              disabled={rows.length === 0}
            >
              {t('ui.exportCsv')}
            </Button>
          </div>
        }
      >
        <div className={styles.filterPair}>
          <SelectField
            label={t('speciesPage.col.status')}
            value={status}
            onChange={(e) => setStatus(e.target.value as SpeciesStatus | '')}
            placeholder={t('common.all')}
            options={SPECIES_STATUSES.map((st) => ({ value: st, label: t(`speciesPage.status.${st}`) }))}
          />
          <SelectField
            label={t('speciesPage.col.authority')}
            value={authority}
            onChange={(e) => setAuthority(e.target.value as SpeciesAuthority | '')}
            placeholder={t('common.all')}
            options={AUTHORITIES.map((a) => ({ value: a, label: t(`speciesPage.authority.${a}`) }))}
          />
        </div>
      </FilterBar>

      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {loading ? (
        <p className={styles.loading}>{t('common.loading')}</p>
      ) : (
        <DataTable
          caption={t('speciesPage.title')}
          minWidth={820}
          empty={
            <EmptyState
              icon="shield"
              title={filtered ? t('ui.noMatch') : t('speciesPage.empty')}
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
              <th scope="col">{t('speciesPage.col.name')}</th>
              <th scope="col">{t('speciesPage.col.authority')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('speciesPage.col.treesFlagged')}
              </th>
              <th scope="col">{t('speciesPage.col.updatedAt')}</th>
              <th scope="col">{t('speciesPage.col.status')}</th>
              <th scope="col" className={tableStyles.actions}>
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className={s.status === 'DELISTED' ? styles.rowDelisted : undefined}>
                <td>
                  <button type="button" className={tableStyles.ref} onClick={() => setOpenId(String(s.id))}>
                    {s.name}
                  </button>
                  <span className={[tableStyles.sub, styles.latin].join(' ')}>{s.scientificName || '-'}</span>
                </td>
                <td>
                  {t(`speciesPage.authority.${s.authority}`)}
                  <span className={tableStyles.sub}>{s.reference || '-'}</span>
                </td>
                <td className={tableStyles.num}>{s.treesFlagged}</td>
                <td>
                  {formatDate(s.updatedAt, locale)}
                  <span className={tableStyles.sub}>{s.updatedBy}</span>
                </td>
                <td>
                  <Badge tone={STATUS_TONE[s.status]}>{t(`speciesPage.status.${s.status}`)}</Badge>
                </td>
                <td className={tableStyles.actions}>
                  <RowMenu label={t('common.moreActions', { name: s.name })} items={actionsFor(s.id)} />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      {!loading && canEdit && (form === 'new' || editItem) && (
        <SpeciesFormDialog
          item={editItem}
          onClose={() => setForm(null)}
          onSaved={(saved, created) => {
            reload();
            setMessage(t(created ? 'speciesPage.addedMsg' : 'speciesPage.updatedMsg', { name: saved.name }));
          }}
        />
      )}
      {openItem && !form && (
        <SpeciesDetailsDialog
          item={openItem}
          onClose={() => setOpenId(null)}
          onEdit={canEdit ? () => setForm(String(openItem.id)) : undefined}
        />
      )}
    </PageBody>
  );
}
