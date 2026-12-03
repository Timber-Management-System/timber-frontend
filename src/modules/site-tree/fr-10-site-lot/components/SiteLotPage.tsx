'use client';

/**
 * FR-10 · S-03.1 Sites & lots (list + map). Register, view and edit happen in popups,
 * like the team template (docs/templates/fr-module): the table updates after each save.
 * No Delete action: permit-linked records are corrected, never removed (BR-09).
 */
import { useState, type FormEvent } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { OsmMap, type MapMarker } from '@/web-requirements/wr-06-map-view';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { DISTRICTS, PERMITS } from '../api/site-lot.api';
import { useSiteLots } from '../hooks/useSiteLots';
import type { OwnershipType, SiteLot, SiteLotFilters } from '../types/site-lot.types';

import { SiteLotDetailsDialog } from './SiteLotDetailsDialog';
import { SiteLotFormDialog } from './SiteLotFormDialog';
import styles from './SiteLot.module.css';
import { OWNERSHIP, STATUS_TONE, siteLotName, statusKey } from './status';

const AREA: Area = 'trees-felling';
const PAGE_SIZE = 10;
const NO_FILTERS: SiteLotFilters = { search: '', district: '', ownershipType: '', permit: '' };

/** Which popup is open – only one at a time, `null` when none is. */
type Popup = { kind: 'create' } | { kind: 'view'; site: SiteLot } | { kind: 'edit'; site: SiteLot } | null;

export function SiteLotPage() {
  const t = useT();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const [draft, setDraft] = useState<SiteLotFilters>(NO_FILTERS);
  const [filters, setFilters] = useState<SiteLotFilters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { items, loading, error, reload } = useSiteLots(filters);

  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const shown = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const from = items.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, items.length);

  // One pin per site/lot in the list (all pages), coloured by status.
  const pins: MapMarker[] = items.map((s) => ({
    id: s.id,
    latitude: s.latitude,
    longitude: s.longitude,
    label: siteLotName(s),
    tone: s.status === 'ACTIVE' ? 'ok' : s.status === 'QUOTA_USED' ? 'warn' : 'neutral',
  }));

  const close = () => setPopup(null);
  const open = (next: Popup) => {
    setMessage('');
    setPopup(next);
  };

  function apply(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setFilters({ ...draft });
  }

  function saved(site: SiteLot, created: boolean) {
    reload();
    setMessage(t(created ? 'siteLot.createdMsg' : 'siteLot.updatedMsg', { name: siteLotName(site) }));
  }

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('siteLot.module') }, { label: t('siteLot.title') }]}
        title={t('siteLot.title')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'create' })}>
              {t('siteLot.register')}
            </Button>
          )
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <form className={styles.filters} onSubmit={apply} role="search">
        <TextField
          label={t('common.search')}
          icon="search"
          placeholder={t('siteLot.searchPlaceholder')}
          value={draft.search}
          onChange={(e) => setDraft({ ...draft, search: e.target.value })}
        />
        <SelectField
          label={t('siteLot.field.district')}
          value={draft.district}
          onChange={(e) => setDraft({ ...draft, district: e.target.value })}
          placeholder={t('common.all')}
          options={DISTRICTS.map((d) => ({ value: d, label: d }))}
        />
        <SelectField
          label={t('siteLot.field.ownership')}
          value={draft.ownershipType}
          onChange={(e) => setDraft({ ...draft, ownershipType: e.target.value as OwnershipType | '' })}
          placeholder={t('common.all')}
          options={OWNERSHIP.map((o) => ({ value: o, label: t(`siteLot.ownership.${o}`) }))}
        />
        <SelectField
          label={t('siteLot.field.permit')}
          value={draft.permit}
          onChange={(e) => setDraft({ ...draft, permit: e.target.value })}
          placeholder={t('common.all')}
          options={PERMITS.map((p) => ({ value: p, label: p }))}
        />
        <Button type="submit" className={styles.apply}>
          {t('common.apply')}
        </Button>
      </form>

      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      <div className={styles.split}>
        <div className={styles.card}>
          <div className={styles.tableWrap}>
            <table className={styles.table} aria-busy={loading}>
              <caption className="sr-only">{t('siteLot.title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('siteLot.col.siteLot')}</th>
                  <th scope="col">{t('siteLot.field.district')}</th>
                  <th scope="col">{t('siteLot.field.owner')}</th>
                  <th scope="col" className={styles.num}>
                    {t('siteLot.col.area')}
                  </th>
                  <th scope="col">{t('siteLot.col.permits')}</th>
                  <th scope="col" className={styles.num}>
                    {t('siteLot.col.trees')}
                  </th>
                  <th scope="col">{t('siteLot.col.status')}</th>
                  <th scope="col">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr>
                    <td colSpan={8} className={styles.empty}>
                      {t('common.loading')}
                    </td>
                  </tr>
                )}
                {!loading && items.length === 0 && (
                  <tr>
                    <td colSpan={8} className={styles.empty}>
                      {t('common.noRecords')}
                    </td>
                  </tr>
                )}
                {!loading &&
                  shown.map((s) => (
                    <tr key={s.id}>
                      <td>
                        {/* Clicking the name opens the view popup – the quickest way to check a site. */}
                        <button type="button" className={styles.ref} onClick={() => open({ kind: 'view', site: s })}>
                          {siteLotName(s)}
                        </button>
                      </td>
                      <td>{s.district}</td>
                      <td>
                        {s.owner}
                        {s.ownershipType !== 'STATE' && (
                          <span className={styles.muted}> ({t(`siteLot.ownership.${s.ownershipType}`)})</span>
                        )}
                      </td>
                      <td className={styles.num}>{s.area}</td>
                      <td className={styles.mono}>{s.permit || '—'}</td>
                      <td className={styles.num}>{s.treeCount}</td>
                      <td className={styles.status}>
                        <Badge tone={STATUS_TONE[s.status]}>{t(statusKey(s.status))}</Badge>
                      </td>
                      <td>
                        <div className={styles.rowActions}>
                          <Button
                            variant="secondary"
                            size="sm"
                            aria-label={t('siteLot.viewFor', { name: siteLotName(s) })}
                            onClick={() => open({ kind: 'view', site: s })}
                          >
                            {t('common.view')}
                          </Button>
                          {canEdit && (
                            <Button
                              variant="secondary"
                              size="sm"
                              aria-label={t('siteLot.editFor', { name: siteLotName(s) })}
                              onClick={() => open({ kind: 'edit', site: s })}
                            >
                              {t('common.edit')}
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <div className={styles.pager}>
            <span>{t('siteLot.showing', { from, to, total: items.length })}</span>
            <nav className={styles.pages} aria-label={t('common.pagination')}>
              <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                ‹ {t('common.prev')}
              </Button>
              {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
                <Button
                  key={p}
                  variant={p === page ? 'secondary' : 'ghost'}
                  size="sm"
                  aria-current={p === page ? 'page' : undefined}
                  onClick={() => setPage(p)}
                >
                  {p}
                </Button>
              ))}
              <Button variant="ghost" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                {t('common.next')} ›
              </Button>
            </nav>
          </div>
        </div>

        <OsmMap
          markers={pins}
          selectedId={selectedId}
          onMarkerClick={(id) => setSelectedId((cur) => (cur === id ? null : id))}
          ariaLabel={t('siteLot.map.list')}
          height={420}
        />
      </div>

      {/* Popups: render each one only while it is open, so it always starts fresh. */}
      {(popup?.kind === 'create' || popup?.kind === 'edit') && (
        <SiteLotFormDialog site={popup.kind === 'edit' ? popup.site : undefined} onClose={close} onSaved={saved} />
      )}
      {popup?.kind === 'view' && (
        <SiteLotDetailsDialog
          site={popup.site}
          onClose={close}
          onEdit={canEdit ? () => open({ kind: 'edit', site: popup.site }) : undefined}
        />
      )}
    </div>
  );
}
