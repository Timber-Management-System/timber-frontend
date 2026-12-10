'use client';

/**
 * FR-11 · S-03.3 Tree survey list. Add, view and edit happen in popups (team template);
 * the table and totals update after each save.
 * No Delete action: survey records are corrected, never removed (BR-09).
 * Approve / reject is FR-12; felling is FR-16.
 */
import { useMemo, useState, type FormEvent } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatCard, type StatCardProps } from '@/shared/components/ui/StatCard';
import type { Area } from '@/shared/lib/auth/permissions';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { OsmMap, type MapMarker } from '@/web-requirements/wr-06-map-view';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { SPECIES } from '../api/tree-survey.api';
import { useSiteLotOptions } from '../hooks/useSiteLotOptions';
import { useTrees } from '../hooks/useTrees';
import type { SurveyTree, TreeStatus, TreeSurveyFilters } from '../types/tree-survey.types';

import { MAP_TONE, STATUSES, STATUS_TONE, isEditable, statusKey } from './status';
import { TreeDetailsDialog } from './TreeDetailsDialog';
import { TreeFormDialog } from './TreeFormDialog';
import styles from './TreeSurvey.module.css';

const AREA: Area = 'trees-felling';
const PAGE_SIZE = 10;
const NO_FILTERS: TreeSurveyFilters = { siteLotId: '', species: '', status: '', surveyedBy: '' };

/** Which popup is open – only one at a time, `null` when none is. */
type Popup = { kind: 'create' } | { kind: 'view'; tree: SurveyTree } | { kind: 'edit'; tree: SurveyTree } | null;

/** The filtered rows as a CSV file. */
function downloadCsv(rows: SurveyTree[], headers: string[]) {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = rows.map((r) =>
    [
      r.treeId,
      r.siteLot,
      r.species,
      r.girth,
      r.height,
      r.volume,
      `${r.latitude}, ${r.longitude}`,
      r.surveyedBy,
      r.status,
    ]
      .map(cell)
      .join(','),
  );
  const blob = new Blob([[headers.map(cell).join(','), ...lines].join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tree-survey.csv';
  a.click();
  URL.revokeObjectURL(url);
}

export function TreeSurveyPage() {
  const t = useT();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const siteLots = useSiteLotOptions();
  const [draft, setDraft] = useState<TreeSurveyFilters>(NO_FILTERS);
  const [filters, setFilters] = useState<TreeSurveyFilters>(NO_FILTERS);
  const [page, setPage] = useState(1);
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { items, loading, error, reload } = useTrees(filters);

  // WR-06: the map is scoped to a site. "All sites" shows one pin per site (with its tree count);
  // choosing a site (pin or filter) zooms to that site and shows only its own trees, coloured by status.
  const [pickedSite, setPickedSite] = useState<string | null>(null);
  const activeSite = pickedSite ?? (filters.siteLotId || null);
  const siteGroups = useMemo(() => {
    const groups = new Map<string, SurveyTree[]>();
    for (const tr of items) groups.set(tr.siteLotId, [...(groups.get(tr.siteLotId) ?? []), tr]);
    return groups;
  }, [items]);
  const siteTrees = activeSite ? (siteGroups.get(activeSite) ?? []) : [];
  const pins: MapMarker[] = activeSite
    ? siteTrees.map((tr) => ({
        id: tr.id,
        latitude: tr.latitude,
        longitude: tr.longitude,
        label: `${tr.treeId} · ${tr.species}`,
        tone: MAP_TONE[tr.status],
      }))
    : [...siteGroups.entries()].map(([id, list]) => ({
        id,
        latitude: list.reduce((n, r) => n + r.latitude, 0) / list.length,
        longitude: list.reduce((n, r) => n + r.longitude, 0) / list.length,
        label: t('treeSurvey.map.sitePin', { site: list[0].siteLot, count: list.length }),
        tone: 'brand' as const,
      }));

  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const shown = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const from = items.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(page * PAGE_SIZE, items.length);

  // Totals for the cards, from the rows that match the filters.
  const totals = useMemo(
    () => ({
      surveyed: items.length,
      volume: Math.round(items.reduce((sum, r) => sum + r.volume, 0) * 10) / 10,
      awaiting: items.filter((r) => r.status === 'PENDING_APPROVAL').length,
      protected: items.filter((r) => r.status === 'PROTECTED').length,
    }),
    [items],
  );
  const surveyors = useMemo(() => [...new Set(items.map((r) => r.surveyedBy).filter(Boolean))].sort(), [items]);

  const close = () => setPopup(null);
  const open = (next: Popup) => {
    setMessage('');
    setPopup(next);
  };
  const editable = (tree: SurveyTree) => canEdit && isEditable(tree.status);

  function apply(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setFilters({ ...draft });
  }

  function saved(tree: SurveyTree, created: boolean) {
    reload();
    setMessage(t(created ? 'treeSurvey.createdMsg' : 'treeSurvey.updatedMsg', { id: tree.treeId }));
  }

  const columns = [
    t('treeSurvey.col.treeId'),
    t('treeSurvey.field.siteLot'),
    t('treeSurvey.field.species'),
    t('treeSurvey.col.girth'),
    t('treeSurvey.col.height'),
    t('treeSurvey.col.volume'),
    t('treeSurvey.col.gps'),
    t('treeSurvey.col.surveyedBy'),
    t('treeSurvey.col.status'),
  ];

  const cards: StatCardProps[] = [
    {
      title: t('treeSurvey.cards.surveyed'),
      value: loading ? '…' : totals.surveyed,
      icon: <Icon name="tree" />,
      tone: 'primary',
    },
    {
      title: t('treeSurvey.cards.volume'),
      value: loading ? '…' : totals.volume,
      unit: loading ? undefined : 'm³',
      icon: <Icon name="box" />,
      tone: 'info',
    },
    {
      title: t('treeSurvey.cards.awaiting'),
      value: loading ? '…' : totals.awaiting,
      icon: <Icon name="clock" />,
      tone: 'warning',
    },
    {
      title: t('treeSurvey.cards.protected'),
      value: loading ? '…' : totals.protected,
      icon: <Icon name="shield" />,
      tone: 'success',
    },
  ];

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('treeSurvey.module') }, { label: t('treeSurvey.title') }]}
        title={t('treeSurvey.title')}
        actions={
          <>
            <Button
              variant="secondary"
              leftIcon={<Icon name="download" />}
              onClick={() => downloadCsv(items, columns)}
              disabled={items.length === 0}
            >
              {t('common.export')}
            </Button>
            {canCreate && (
              <Button leftIcon={<Icon name="plus" />} onClick={() => open({ kind: 'create' })}>
                {t('treeSurvey.add')}
              </Button>
            )}
          </>
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <section className={styles.cards} aria-label={t('treeSurvey.cards.label')} aria-busy={loading}>
        {cards.map((card) => (
          <StatCard key={card.title} {...card} />
        ))}
      </section>

      <form className={styles.filters} onSubmit={apply} role="search">
        <SelectField
          label={t('treeSurvey.field.siteLot')}
          value={draft.siteLotId}
          onChange={(e) => setDraft({ ...draft, siteLotId: e.target.value })}
          placeholder={t('common.all')}
          options={siteLots}
        />
        <SelectField
          label={t('treeSurvey.field.species')}
          value={draft.species}
          onChange={(e) => setDraft({ ...draft, species: e.target.value })}
          placeholder={t('common.all')}
          options={SPECIES.map((s) => ({ value: s.name, label: s.name }))}
        />
        <SelectField
          label={t('treeSurvey.col.status')}
          value={draft.status}
          onChange={(e) => setDraft({ ...draft, status: e.target.value as TreeStatus | '' })}
          placeholder={t('common.all')}
          options={STATUSES.map((s) => ({ value: s, label: t(statusKey(s)) }))}
        />
        <SelectField
          label={t('treeSurvey.col.surveyedBy')}
          value={draft.surveyedBy}
          onChange={(e) => setDraft({ ...draft, surveyedBy: e.target.value })}
          placeholder={t('common.all')}
          options={surveyors.map((s) => ({ value: s, label: s }))}
        />
        <Button type="submit" className={styles.apply}>
          {t('common.apply')}
        </Button>
      </form>

      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      <section className={styles.mapCard} aria-label={t('treeSurvey.map.title')}>
        <div className={styles.mapHead}>
          <h2 className={styles.mapTitle}>{t('treeSurvey.map.title')}</h2>
          <p className={styles.mapHint}>
            {activeSite
              ? t('treeSurvey.map.siteHint', { site: siteTrees[0]?.siteLot ?? '', count: siteTrees.length })
              : t('treeSurvey.map.allHint', { count: siteGroups.size })}
          </p>
          {activeSite && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setPickedSite(null);
                setDraft({ ...draft, siteLotId: '' });
                setFilters({ ...filters, siteLotId: '' });
                setPage(1);
                setSelectedId(null);
              }}
            >
              {t('treeSurvey.map.allSites')}
            </Button>
          )}
        </div>
        <OsmMap
          markers={pins}
          selectedId={selectedId}
          onMarkerClick={(id) => {
            if (activeSite) setSelectedId((cur) => (cur === id ? null : id));
            else setPickedSite(id);
          }}
          ariaLabel={t('treeSurvey.map.title')}
          height={360}
        />
        <ul className={styles.legend}>
          {(['APPROVED', 'PENDING_APPROVAL', 'PROTECTED', 'REJECTED'] as TreeStatus[]).map((s) => (
            <li key={s}>
              <span className={`${styles.dot} ${styles[`dot_${MAP_TONE[s]}`]}`} aria-hidden="true" />
              {t(statusKey(s))}
            </li>
          ))}
        </ul>
      </section>

      <div className={styles.card}>
        <div className={styles.tableWrap}>
          <table className={styles.table} aria-busy={loading}>
            <caption className="sr-only">{t('treeSurvey.title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('treeSurvey.col.treeId')}</th>
                <th scope="col">{t('treeSurvey.field.siteLot')}</th>
                <th scope="col">{t('treeSurvey.field.species')}</th>
                <th scope="col" className={styles.num}>
                  {t('treeSurvey.col.girth')}
                </th>
                <th scope="col" className={styles.num}>
                  {t('treeSurvey.col.height')}
                </th>
                <th scope="col" className={styles.num}>
                  {t('treeSurvey.col.volume')}
                </th>
                <th scope="col" className={styles.wide}>
                  {t('treeSurvey.col.gps')}
                </th>
                <th scope="col" className={styles.wide}>
                  {t('treeSurvey.field.photo')}
                </th>
                <th scope="col">{t('treeSurvey.col.surveyedBy')}</th>
                <th scope="col">{t('treeSurvey.col.status')}</th>
                <th scope="col">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={11} className={styles.empty}>
                    {t('common.loading')}
                  </td>
                </tr>
              )}
              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={11} className={styles.empty}>
                    {t('common.noRecords')}
                  </td>
                </tr>
              )}
              {!loading &&
                shown.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <button type="button" className={styles.ref} onClick={() => open({ kind: 'view', tree: r })}>
                        {r.treeId}
                      </button>
                    </td>
                    <td className={styles.nowrap}>{r.siteLot}</td>
                    <td>{r.species}</td>
                    <td className={styles.num}>{r.girth}</td>
                    <td className={styles.num}>{r.height}</td>
                    <td className={styles.num}>{r.volume.toFixed(2)}</td>
                    <td className={`${styles.gps} ${styles.wide}`}>
                      {r.latitude.toFixed(2)}, {r.longitude.toFixed(2)}
                    </td>
                    <td className={styles.wide}>{r.photo ? t('treeSurvey.photo.yes') : '—'}</td>
                    <td>{r.surveyedBy || '—'}</td>
                    <td className={styles.status}>
                      <Badge tone={STATUS_TONE[r.status]}>{t(statusKey(r.status))}</Badge>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <Button
                          variant="secondary"
                          size="sm"
                          aria-label={t('treeSurvey.viewFor', { id: r.treeId })}
                          onClick={() => open({ kind: 'view', tree: r })}
                        >
                          {t('common.view')}
                        </Button>
                        {editable(r) && (
                          <Button
                            variant="secondary"
                            size="sm"
                            aria-label={t('treeSurvey.editFor', { id: r.treeId })}
                            onClick={() => open({ kind: 'edit', tree: r })}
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
          <span>{t('treeSurvey.showing', { from, to, total: items.length })}</span>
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

      <div className={styles.note}>
        <Callout tone="warn">{t('treeSurvey.note')}</Callout>
      </div>

      {(popup?.kind === 'create' || popup?.kind === 'edit') && (
        <TreeFormDialog
          tree={popup.kind === 'edit' ? popup.tree : undefined}
          siteLots={siteLots}
          defaultSiteLotId={filters.siteLotId}
          onClose={close}
          onSaved={saved}
        />
      )}
      {popup?.kind === 'view' && (
        <TreeDetailsDialog
          tree={popup.tree}
          onClose={close}
          onEdit={editable(popup.tree) ? () => open({ kind: 'edit', tree: popup.tree }) : undefined}
        />
      )}
    </div>
  );
}