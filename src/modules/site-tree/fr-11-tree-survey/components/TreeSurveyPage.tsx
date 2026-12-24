'use client';

/**
 * FR-11 · S-03.3 Tree survey. Add, view and edit happen in popups; the open tree and the form are
 * in the address (?tree=…, ?form=new|<id>) so the browser Back button closes them.
 * Tree tags (QR with the tree number) print as an A4 PDF to fix on each standing tree.
 * No Delete action: survey records are corrected, never removed (BR-09).
 * Approve / reject is FR-12; felling is FR-16.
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
import { formatDate } from '@/shared/lib/format';
import { getCompanyName } from '@/shared/lib/system-settings';
import { directionsUrl, hasLocation, OsmMap, type MapMarker } from '@/web-requirements/wr-06-map-view';
import { downloadQrTags, type QrTag } from '@/web-requirements/wr-07-printing';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useTreeFormOptions } from '../hooks/useTreeFormOptions';
import { useTrees } from '../hooks/useTrees';
import type { SurveyTree, TreeStatus, TreeSurveyFilters } from '../types/tree-survey.types';

import { MAP_TONE, STATUSES, STATUS_TONE, isEditable, statusKey } from './status';
import { TreeDetailsDialog } from './TreeDetailsDialog';
import { TreeFormDialog } from './TreeFormDialog';
import styles from './TreeSurvey.module.css';

const AREA: Area = 'trees-felling';
/** Load every tree once; the filters run in the browser so they apply as you type. */
const ALL: TreeSurveyFilters = { siteLotId: '', species: '', status: '', surveyedBy: '' };

export function TreeSurveyPage() {
  const t = useT();
  const locale = useLocale();
  const canCreate = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const { species: speciesOptions, siteLots } = useTreeFormOptions();
  const { items, loading, error, reload } = useTrees(ALL);

  const [search, setSearch] = useState('');
  const [site, setSite] = useState('');
  const [species, setSpecies] = useState('');
  const [status, setStatus] = useState<TreeStatus | ''>('');
  const [surveyor, setSurveyor] = useState('');
  const [message, setMessage] = useState('');
  const [printing, setPrinting] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pickedSite, setPickedSite] = useState<string | null>(null);
  const [openId, setOpenId] = useUrlParam('tree');
  const [form, setForm] = useUrlParam('form');

  const surveyors = useMemo(() => [...new Set(items.map((r) => r.surveyedBy).filter(Boolean))].sort(), [items]);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (r) =>
        (!q || `${r.treeId} ${r.siteLot} ${r.species} ${r.surveyedBy}`.toLowerCase().includes(q)) &&
        (!site || r.siteLotId === site) &&
        (!species || r.species === species) &&
        (!status || r.status === status) &&
        (!surveyor || r.surveyedBy === surveyor),
    );
  }, [items, search, site, species, status, surveyor]);

  const activeCount = [site, species, status, surveyor].filter(Boolean).length;
  const filtered = activeCount > 0 || search.trim() !== '';
  function clearFilters() {
    setSearch('');
    setSite('');
    setSpecies('');
    setStatus('');
    setSurveyor('');
    setPickedSite(null);
    setSelectedId(null);
  }

  // WR-06: "All sites" shows one pin per site (with its tree count); choosing a site (pin or
  // filter) zooms to that site and shows only its own trees, coloured by status.
  const activeSite = pickedSite ?? (site || null);
  const siteGroups = useMemo(() => {
    const groups = new Map<string, SurveyTree[]>();
    for (const tr of rows) groups.set(tr.siteLotId, [...(groups.get(tr.siteLotId) ?? []), tr]);
    return groups;
  }, [rows]);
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

  const count = (st: TreeStatus) => items.filter((r) => r.status === st).length;
  const volume = Math.round(items.reduce((sum, r) => sum + r.volume, 0) * 10) / 10;
  const openTree = openId ? items.find((r) => r.id === openId) : undefined;
  const editTree = form && form !== 'new' ? items.find((r) => r.id === form) : undefined;
  const editable = (tree: SurveyTree) => canEdit && isEditable(tree.status);
  // Tags go on standing trees only.
  const taggable = rows.filter((r) => r.status !== 'FELLED');

  const tagFor = (r: SurveyTree): QrTag => ({
    value: r.treeId,
    lines: [
      t('treeSurvey.tag.species', { species: r.species, status: t(statusKey(r.status)) }),
      t('treeSurvey.tag.size', { girth: r.girth, height: r.height, volume: r.volume.toFixed(2) }),
      r.siteLot,
      `${r.latitude.toFixed(5)}, ${r.longitude.toFixed(5)}`,
    ],
  });

  async function printTags(trees: SurveyTree[], name: string) {
    if (trees.length === 0) return;
    setPrinting(true);
    try {
      const company = getCompanyName() || 'TimberTrack';
      await downloadQrTags(name, {
        title: t('treeSurvey.pdf.title'),
        subtitle: t('treeSurvey.pdf.subtitle', { count: trees.length, company }),
        footer: company,
        tags: trees.map(tagFor),
      });
      setMessage(t('treeSurvey.pdf.done', { count: trees.length }));
    } catch {
      setMessage(t('ui.pdfFailed'));
    } finally {
      setPrinting(false);
    }
  }

  function actionsFor(r: SurveyTree): RowMenuItem[] {
    const actions: RowMenuItem[] = [{ label: t('common.view'), icon: 'eye', onSelect: () => setOpenId(r.id) }];
    if (editable(r)) actions.push({ label: t('common.edit'), icon: 'edit', onSelect: () => setForm(r.id) });
    if (r.status !== 'FELLED') {
      actions.push({
        label: t('treeSurvey.printTag'),
        icon: 'download',
        onSelect: () => void printTags([r], `tree-tag-${r.treeId}`),
      });
    }
    if (hasLocation(r.latitude, r.longitude)) {
      actions.push({
        label: t('map.directions'),
        icon: 'mapPin',
        onSelect: () => window.open(directionsUrl(r.latitude, r.longitude), '_blank', 'noopener,noreferrer'),
      });
    }
    return actions;
  }

  function exportCsv() {
    const file = downloadCsv(
      'tree-survey',
      [
        t('treeSurvey.col.treeId'),
        t('treeSurvey.field.siteLot'),
        t('treeSurvey.field.species'),
        t('treeSurvey.col.girth'),
        t('treeSurvey.col.height'),
        t('treeSurvey.col.volume'),
        t('treeSurvey.field.latitude'),
        t('treeSurvey.field.longitude'),
        t('treeSurvey.col.surveyedBy'),
        t('treeSurvey.col.surveyedOn'),
        t('treeSurvey.col.status'),
      ],
      rows.map((r) => [
        r.treeId,
        r.siteLot,
        r.species,
        r.girth,
        r.height,
        r.volume,
        r.latitude,
        r.longitude,
        r.surveyedBy,
        formatDate(r.surveyedAt, locale),
        t(statusKey(r.status)),
      ]),
    );
    setMessage(t('ui.downloaded', { file }));
  }

  return (
    <PageBody>
      <PageHeader
        title={t('treeSurvey.title')}
        description={t('treeSurvey.intro')}
        actions={
          canCreate && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => setForm('new')}>
              {t('treeSurvey.add')}
            </Button>
          )
        }
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <StatTiles
        label={t('treeSurvey.cards.label')}
        tiles={[
          {
            id: 'all',
            label: t('treeSurvey.cards.surveyed'),
            value: loading ? '…' : items.length,
            icon: 'tree',
            hint: t('treeSurvey.cards.volumeHint', { volume }),
            active: status === '',
            onClick: () => setStatus(''),
          },
          {
            id: 'awaiting',
            label: t('treeSurvey.cards.awaiting'),
            value: loading ? '…' : count('PENDING_APPROVAL'),
            icon: 'clock',
            tone: 'warn',
            hint: t('treeSurvey.cards.awaitingHint'),
            active: status === 'PENDING_APPROVAL',
            onClick: () => setStatus(status === 'PENDING_APPROVAL' ? '' : 'PENDING_APPROVAL'),
          },
          {
            id: 'approved',
            label: t(statusKey('APPROVED')),
            value: loading ? '…' : count('APPROVED'),
            icon: 'check',
            tone: 'ok',
            hint: t('treeSurvey.cards.approvedHint'),
            active: status === 'APPROVED',
            onClick: () => setStatus(status === 'APPROVED' ? '' : 'APPROVED'),
          },
          {
            id: 'protected',
            label: t('treeSurvey.cards.protected'),
            value: loading ? '…' : count('PROTECTED'),
            icon: 'shield',
            tone: 'crit',
            hint: t('treeSurvey.cards.protectedHint'),
            active: status === 'PROTECTED',
            onClick: () => setStatus(status === 'PROTECTED' ? '' : 'PROTECTED'),
          },
        ]}
      />

      <FilterBar
        search={{
          label: t('common.search'),
          value: search,
          onChange: setSearch,
          placeholder: t('treeSurvey.searchPlaceholder'),
        }}
        activeCount={activeCount}
        onClear={filtered ? clearFilters : undefined}
        summary={t('ui.showing', { count: rows.length, total: items.length })}
        actions={
          <>
            <Button
              variant="secondary"
              leftIcon={<Icon name="download" />}
              onClick={() => void printTags(taggable, 'tree-tags')}
              disabled={taggable.length === 0 || printing}
            >
              {printing ? t('ui.preparingPdf') : t('treeSurvey.printTags', { count: taggable.length })}
            </Button>
            <Button
              variant="secondary"
              leftIcon={<Icon name="download" />}
              onClick={exportCsv}
              disabled={rows.length === 0}
            >
              {t('ui.exportCsv')}
            </Button>
          </>
        }
      >
        <SelectField
          label={t('treeSurvey.field.siteLot')}
          value={site}
          onChange={(e) => {
            setSite(e.target.value);
            setPickedSite(null);
            setSelectedId(null);
          }}
          placeholder={t('common.all')}
          options={siteLots}
        />
        <SelectField
          label={t('treeSurvey.field.species')}
          value={species}
          onChange={(e) => setSpecies(e.target.value)}
          placeholder={t('common.all')}
          options={speciesOptions.map((s) => ({ value: s.name, label: s.name }))}
        />
        <SelectField
          label={t('treeSurvey.col.status')}
          value={status}
          onChange={(e) => setStatus(e.target.value as TreeStatus | '')}
          placeholder={t('common.all')}
          options={STATUSES.map((s) => ({ value: s, label: t(statusKey(s)) }))}
        />
        <SelectField
          label={t('treeSurvey.col.surveyedBy')}
          value={surveyor}
          onChange={(e) => setSurveyor(e.target.value)}
          placeholder={t('common.all')}
          options={surveyors.map((s) => ({ value: s, label: s }))}
        />
      </FilterBar>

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
                setSite('');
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

      {loading ? (
        <p className={styles.loading}>{t('common.loading')}</p>
      ) : (
        <DataTable
          caption={t('treeSurvey.title')}
          minWidth={900}
          empty={
            <EmptyState
              icon="tree"
              title={filtered ? t('ui.noMatch') : t('treeSurvey.empty')}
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
              <th scope="col">{t('treeSurvey.col.treeId')}</th>
              <th scope="col">{t('treeSurvey.field.siteLot')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('treeSurvey.col.girth')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('treeSurvey.col.height')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('treeSurvey.col.volume')}
              </th>
              <th scope="col">{t('treeSurvey.col.surveyedBy')}</th>
              <th scope="col">{t('treeSurvey.col.status')}</th>
              <th scope="col" className={tableStyles.actions}>
                <span className="sr-only">{t('common.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={r.id === selectedId ? styles.rowSelected : undefined}>
                <td>
                  <button type="button" className={tableStyles.ref} onClick={() => setOpenId(r.id)}>
                    {r.treeId}
                  </button>
                  <span className={tableStyles.sub}>{r.species}</span>
                </td>
                <td>
                  {r.siteLot}
                  <span className={[tableStyles.sub, tableStyles.mono].join(' ')}>
                    {r.latitude.toFixed(4)}, {r.longitude.toFixed(4)}
                  </span>
                </td>
                <td className={tableStyles.num}>{r.girth}</td>
                <td className={tableStyles.num}>{r.height}</td>
                <td className={tableStyles.num}>{r.volume.toFixed(2)}</td>
                <td>
                  {r.surveyedBy || '-'}
                  <span className={tableStyles.sub}>{formatDate(r.surveyedAt, locale)}</span>
                </td>
                <td>
                  <Badge tone={STATUS_TONE[r.status]}>{t(statusKey(r.status))}</Badge>
                </td>
                <td className={tableStyles.actions}>
                  <RowMenu label={t('common.moreActions', { name: r.treeId })} items={actionsFor(r)} />
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <div className={styles.note}>
        <Callout tone="warn">{t('treeSurvey.note')}</Callout>
      </div>

      {!loading && (form === 'new' || (editTree && editable(editTree))) && (
        <TreeFormDialog
          tree={editTree}
          siteLots={siteLots}
          species={speciesOptions}
          defaultSiteLotId={site}
          onClose={() => setForm(null)}
          onSaved={(tree, created, photoFailed) => {
            reload();
            const saved = t(created ? 'treeSurvey.createdMsg' : 'treeSurvey.updatedMsg', { id: tree.treeId });
            setMessage(photoFailed ? `${saved} ${t('treeSurvey.photoFailed')}` : saved);
          }}
        />
      )}
      {openTree && !form && (
        <TreeDetailsDialog
          tree={openTree}
          onClose={() => setOpenId(null)}
          onEdit={editable(openTree) ? () => setForm(openTree.id) : undefined}
          onPrintTag={
            openTree.status !== 'FELLED' ? () => printTags([openTree], `tree-tag-${openTree.treeId}`) : undefined
          }
        />
      )}
    </PageBody>
  );
}
