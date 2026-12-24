'use client';

/**
 * FR-10 · S-03.1 Sites & lots (list + map). Register, view and edit happen in popups; the open
 * record and the form are in the address (?site=…, ?form=new|<id>) so the browser Back button
 * closes them instead of leaving the page.
 * No Delete action: permit-linked records are corrected, never removed (BR-09).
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
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { directionsUrl, hasLocation, OsmMap, type MapMarker } from '@/web-requirements/wr-06-map-view';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { DISTRICTS } from '../api/site-lot.api';
import { useSiteLots } from '../hooks/useSiteLots';
import type { OwnershipType, SiteLot, SiteLotFilters, SiteStatus } from '../types/site-lot.types';

import { SiteLotDetailsDialog } from './SiteLotDetailsDialog';
import { SiteLotFormDialog } from './SiteLotFormDialog';
import styles from './SiteLot.module.css';
import { OWNERSHIP, STATUS_TONE, siteLotName, statusKey } from './status';

const AREA: Area = 'trees-felling';
/** Load every lot once; the filters below run in the browser so they apply as you type. */
const ALL: SiteLotFilters = { search: '', district: '', ownershipType: '', permit: '' };
/** The summary tiles; closed lots are only in the status filter. */
const STATUSES = ['ACTIVE', 'SURVEY_PENDING', 'QUOTA_USED'] as const satisfies readonly SiteStatus[];
const FILTER_STATUSES: SiteStatus[] = [...STATUSES, 'CLOSED'];
const STATUS_ICON = { ACTIVE: 'check', SURVEY_PENDING: 'clock', QUOTA_USED: 'warning' } as const;

export function SiteLotPage() {
  const t = useT();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const { items, loading, error, reload } = useSiteLots(ALL);

  const [search, setSearch] = useState('');
  const [district, setDistrict] = useState('');
  const [ownership, setOwnership] = useState<OwnershipType | ''>('');
  const [permit, setPermit] = useState('');
  const [status, setStatus] = useState<SiteStatus | ''>('');
  const [message, setMessage] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openId, setOpenId] = useUrlParam('site');
  const [form, setForm] = useUrlParam('form');

  const permits = useMemo(() => [...new Set(items.map((s) => s.permit).filter(Boolean))].sort(), [items]);
  const districts = useMemo(() => DISTRICTS.filter((d) => items.some((s) => s.district === d)), [items]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (s) =>
        (!q ||
          `${s.siteName} ${s.lotNumber} ${s.owner} ${s.district} ${s.gnDivision} ${s.permit}`
            .toLowerCase()
            .includes(q)) &&
        (!district || s.district === district) &&
        (!ownership || s.ownershipType === ownership) &&
        (!permit || s.permit === permit) &&
        (!status || s.status === status),
    );
  }, [items, search, district, ownership, permit, status]);

  const activeCount = [district, ownership, permit, status].filter(Boolean).length;
  const filtered = activeCount > 0 || search.trim() !== '';
  function clearFilters() {
    setSearch('');
    setDistrict('');
    setOwnership('');
    setPermit('');
    setStatus('');
  }

  const openSite = openId ? items.find((s) => s.id === openId) : undefined;
  const editSite = form && form !== 'new' ? items.find((s) => s.id === form) : undefined;

  // One pin per lot in the filtered list, coloured by status.
  const pins: MapMarker[] = rows.map((s) => ({
    id: s.id,
    latitude: s.latitude,
    longitude: s.longitude,
    label: siteLotName(s),
    tone: s.status === 'ACTIVE' ? 'ok' : s.status === 'QUOTA_USED' ? 'warn' : 'neutral',
  }));

  function saved(site: SiteLot, created: boolean) {
    reload();
    setMessage(t(created ? 'siteLot.createdMsg' : 'siteLot.updatedMsg', { name: siteLotName(site) }));
  }

  function actionsFor(s: SiteLot): RowMenuItem[] {
    const actions: RowMenuItem[] = [{ label: t('common.view'), icon: 'eye', onSelect: () => setOpenId(s.id) }];
    if (canEdit && s.status !== 'CLOSED')
      actions.push({ label: t('common.edit'), icon: 'edit', onSelect: () => setForm(s.id) });
    if (hasLocation(s.latitude, s.longitude)) {
      actions.push({
        label: t('map.directions'),
        icon: 'mapPin',
        onSelect: () => window.open(directionsUrl(s.latitude, s.longitude), '_blank', 'noopener,noreferrer'),
      });
    }
    return actions;
  }

  function exportCsv() {
    const file = downloadCsv(
      'sites-and-lots',
      [
        t('siteLot.field.siteName'),
        t('siteLot.field.lotNumber'),
        t('siteLot.field.district'),
        t('siteLot.field.gnDivision'),
        t('siteLot.field.owner'),
        t('siteLot.field.ownershipType'),
        t('siteLot.col.area'),
        t('siteLot.field.permit'),
        t('siteLot.col.trees'),
        t('siteLot.col.status'),
        t('siteLot.field.latitude'),
        t('siteLot.field.longitude'),
      ],
      rows.map((s) => [
        s.siteName,
        s.lotNumber,
        s.district,
        s.gnDivision,
        s.owner,
        t(`siteLot.ownership.${s.ownershipType}`),
        s.area,
        s.permit,
        s.treeCount,
        t(statusKey(s.status)),
        s.latitude,
        s.longitude,
      ]),
    );
    setMessage(t('ui.downloaded', { file }));
  }

  const count = (st: SiteStatus) => items.filter((s) => s.status === st).length;

  return (
    <PageBody>
      <PageHeader
        title={t('siteLot.title')}
        description={t('siteLot.intro')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => setForm('new')}>
              {t('siteLot.register')}
            </Button>
          )
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <StatTiles
        label={t('siteLot.tilesLabel')}
        tiles={[
          {
            id: 'all',
            label: t('siteLot.tile.all'),
            value: items.length,
            icon: 'mapPin',
            hint: t('siteLot.tile.allHint', { trees: items.reduce((sum, s) => sum + s.treeCount, 0) }),
            active: status === '',
            onClick: () => setStatus(''),
          },
          ...STATUSES.map((st) => ({
            id: st,
            label: t(statusKey(st)),
            value: count(st),
            icon: STATUS_ICON[st],
            tone: STATUS_TONE[st] === 'neutral' ? undefined : STATUS_TONE[st],
            hint: t(`siteLot.tile.hint.${st}`),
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
          placeholder: t('siteLot.searchPlaceholder'),
        }}
        activeCount={activeCount}
        onClear={filtered ? clearFilters : undefined}
        summary={t('ui.showing', { count: rows.length, total: items.length })}
        actions={
          /* CHANGED: same standard Export CSV button as the Company licences screen */
          <div className={styles.exportAction}>
            <Button
              variant="primary"
              rightIcon={<Icon name="download" />}
              onClick={exportCsv}
              disabled={rows.length === 0}
            >
              {t('ui.exportCsv')}
            </Button>
          </div>
        }
      >
        <SelectField
          label={t('siteLot.field.district')}
          value={district}
          onChange={(e) => setDistrict(e.target.value)}
          placeholder={t('common.all')}
          options={districts.map((d) => ({ value: d, label: d }))}
        />
        <SelectField
          label={t('siteLot.field.ownership')}
          value={ownership}
          onChange={(e) => setOwnership(e.target.value as OwnershipType | '')}
          placeholder={t('common.all')}
          options={OWNERSHIP.map((o) => ({ value: o, label: t(`siteLot.ownership.${o}`) }))}
        />
        <SelectField
          label={t('siteLot.field.permit')}
          value={permit}
          onChange={(e) => setPermit(e.target.value)}
          placeholder={t('common.all')}
          options={permits.map((p) => ({ value: p, label: p }))}
        />
        <SelectField
          label={t('siteLot.col.status')}
          value={status}
          onChange={(e) => setStatus(e.target.value as SiteStatus | '')}
          placeholder={t('common.all')}
          options={FILTER_STATUSES.map((st) => ({ value: st, label: t(statusKey(st)) }))}
        />
      </FilterBar>

      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      <div className={styles.split}>
        {loading ? (
          <p className={styles.loading}>{t('common.loading')}</p>
        ) : (
          <DataTable
            caption={t('siteLot.title')}
            minWidth={760}
            empty={
              <EmptyState
                icon="mapPin"
                title={filtered ? t('ui.noMatch') : t('siteLot.empty')}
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
                <th scope="col">{t('siteLot.col.siteLot')}</th>
                <th scope="col">{t('siteLot.field.district')}</th>
                <th scope="col">{t('siteLot.field.owner')}</th>
                <th scope="col" className={tableStyles.num}>
                  {t('siteLot.col.area')}
                </th>
                <th scope="col">{t('siteLot.col.permits')}</th>
                <th scope="col" className={tableStyles.num}>
                  {t('siteLot.col.trees')}
                </th>
                <th scope="col">{t('siteLot.col.status')}</th>
                <th scope="col" className={tableStyles.actions}>
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className={s.id === selectedId ? styles.rowSelected : undefined}>
                  <td>
                    <button
                      type="button"
                      className={[tableStyles.ref, styles.name].join(' ')}
                      onClick={() => setOpenId(s.id)}
                      aria-label={t('siteLot.viewFor', { name: siteLotName(s) })}
                    >
                      {s.siteName}
                    </button>
                    <span className={tableStyles.sub}>{s.lotNumber}</span>
                  </td>
                  <td>
                    {s.district}
                    {s.gnDivision && <span className={tableStyles.sub}>{s.gnDivision}</span>}
                  </td>
                  <td>
                    {s.owner}
                    <span className={tableStyles.sub}>{t(`siteLot.ownership.${s.ownershipType}`)}</span>
                  </td>
                  <td className={tableStyles.num}>{s.area}</td>
                  <td className={tableStyles.mono}>{s.permit || '-'}</td>
                  <td className={tableStyles.num}>{s.treeCount}</td>
                  <td>
                    <Badge tone={STATUS_TONE[s.status]}>{t(statusKey(s.status))}</Badge>
                  </td>
                  <td className={tableStyles.actions}>
                    <RowMenu label={t('common.moreActions', { name: siteLotName(s) })} items={actionsFor(s)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}

        <OsmMap
          markers={pins}
          selectedId={selectedId}
          onMarkerClick={(id) => setSelectedId((cur) => (cur === id ? null : id))}
          ariaLabel={t('siteLot.map.list')}
          height={420}
        />
      </div>

      {/* Popups render only while open, so each starts fresh. Wait for the list so ?form=<id> finds its lot. */}
      {!loading && (form === 'new' || editSite) && (
        <SiteLotFormDialog site={editSite} onClose={() => setForm(null)} onSaved={saved} />
      )}
      {openSite && !form && (
        <SiteLotDetailsDialog
          site={openSite}
          onClose={() => setOpenId(null)}
          onEdit={canEdit && openSite.status !== 'CLOSED' ? () => setForm(openSite.id) : undefined}
        />
      )}
    </PageBody>
  );
}