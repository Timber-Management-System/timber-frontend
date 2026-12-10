'use client';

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
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { TabPanel, Tabs } from '@/shared/components/ui/Tabs';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useStockCopy } from '../copy';
import { useStockLines } from '../hooks/useStockLines';
import type { ItemType } from '../types';
import { GRADES, ITEM_TYPES, availableM3, fmt, stockStatus, type StockStatusKey } from '../utils';
import { ItemDetail } from './ItemDetail';
import { ReleaseForm } from './ReleaseForm';
import { ReserveForm } from './ReserveForm';
import { StockForm } from './StockForm';
import styles from './styles.module.css';

type Tab = 'all' | ItemType;
const TABS: Tab[] = ['all', ...ITEM_TYPES];
/** `held` = any line with timber reserved (part or all of it). */
type StatusFilter = StockStatusKey | 'held' | '';
const STATUSES: Exclude<StatusFilter, ''>[] = [
  'available',
  'held',
  'partReserved',
  'reserved',
  'lowStock',
  'outOfStock',
  'inProcess',
];
const TAB_PREFIX = 'stock-type';
const AREA = 'inventory';

/** FR-30: stock by species, grade, size and storage location. */
export function StockByLocationPage() {
  const tr = useT();
  const copy = useStockCopy();
  const t = copy.page;
  const canAdd = usePermission(AREA, 'C');
  const canEdit = usePermission(AREA, 'U');
  const { items, notice, addStock, editStock, reserveStock, releaseStock } = useStockLines();
  const [tab, setTab] = useState<Tab>('all');
  const [species, setSpecies] = useState('');
  const [grade, setGrade] = useState('');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<StatusFilter>('');
  const [q, setQ] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [reserveId, setReserveId] = useState<string | null>(null);
  const [releaseId, setReleaseId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  /** Every filter except the type tab, so each tab can show how many lines it would list. */
  const matching = useMemo(
    () =>
      items.filter(
        (i) =>
          (!species || i.species === species) &&
          (!grade || i.grade === grade) &&
          (!location || i.location === location) &&
          (!status || (status === 'held' ? i.reservedM3 > 0 : stockStatus(i).key === status)) &&
          (!q || `${i.code} ${i.species} ${i.size} ${i.location}`.toLowerCase().includes(q.trim().toLowerCase())),
      ),
    [items, species, grade, location, status, q],
  );
  const rows = useMemo(() => matching.filter((i) => tab === 'all' || i.type === tab), [matching, tab]);

  const stats = useMemo(
    () => ({
      logs: items.filter((i) => i.type === 'raw_log').length,
      finished: items.filter((i) => i.type === 'finished').reduce((s, i) => s + i.onHandM3, 0),
      reserved: items.reduce((s, i) => s + i.reservedM3, 0),
      low: items.filter((i) => stockStatus(i).key === 'lowStock').length,
    }),
    [items],
  );

  const speciesOptions = useMemo(() => [...new Set(items.map((i) => i.species))].sort(), [items]);
  const locationOptions = useMemo(() => [...new Set(items.map((i) => i.location))].sort(), [items]);
  const activeCount = [species, grade, location, status].filter(Boolean).length;
  const clearFilters = () => {
    setSpecies('');
    setGrade('');
    setLocation('');
    setStatus('');
    setQ('');
  };
  const showTab = (next: Tab) => {
    setTab(next);
    setStatus('');
  };

  const exportCsv = () =>
    downloadCsv(
      t.csvName,
      [
        t.cols.code,
        t.cols.type,
        t.cols.species,
        t.cols.grade,
        t.cols.size,
        t.cols.location,
        t.cols.onHand,
        t.cols.reserved,
        t.cols.available,
        t.cols.status,
      ],
      rows.map((i) => [
        i.code,
        copy.itemType[i.type],
        i.species,
        i.grade ?? '',
        i.size,
        i.location,
        fmt(i.onHandM3),
        fmt(i.reservedM3),
        fmt(availableM3(i)),
        copy.stockStatus[stockStatus(i).key],
      ]),
    );

  const detail = items.find((i) => i.id === detailId);
  const editing = items.find((i) => i.id === editId);
  const reserving = items.find((i) => i.id === reserveId);
  const releasing = items.find((i) => i.id === releaseId);

  return (
    <PageBody>
      <PageHeader
        title={t.title}
        description={t.subtitle}
        actions={
          canAdd && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => setAdding(true)}>
              {t.addStock}
            </Button>
          )
        }
      />

      {notice && (
        <div className={styles.notice} aria-live="polite">
          <Callout tone="ok">{notice}</Callout>
        </div>
      )}

      <StatTiles
        label={tr('ui.summary')}
        tiles={[
          {
            id: 'logs',
            label: t.stats.logs,
            value: stats.logs,
            unit: t.stats.logsUnit,
            hint: t.stats.logsFoot,
            icon: 'tree',
            onClick: () => showTab('raw_log'),
            active: tab === 'raw_log' && !status,
          },
          {
            id: 'finished',
            label: t.stats.finished,
            value: fmt(stats.finished),
            unit: 'm³',
            hint: t.stats.finishedFoot,
            icon: 'box',
            onClick: () => showTab('finished'),
            active: tab === 'finished' && !status,
          },
          {
            id: 'reserved',
            label: t.stats.reserved,
            value: fmt(stats.reserved),
            unit: 'm³',
            hint: t.stats.reservedFoot,
            icon: 'clipboard',
            tone: stats.reserved ? 'warn' : 'neutral',
            onClick: () => {
              setTab('all');
              setStatus(status === 'held' ? '' : 'held');
            },
            active: status === 'held',
          },
          {
            id: 'low',
            label: t.stats.low,
            value: stats.low,
            unit: t.stats.items,
            hint: t.stats.lowFoot,
            icon: 'warning',
            tone: stats.low ? 'crit' : 'neutral',
            onClick: () => {
              setTab('all');
              setStatus(status === 'lowStock' ? '' : 'lowStock');
            },
            active: status === 'lowStock',
          },
        ]}
      />

      <Tabs
        label={t.typeLabel}
        idPrefix={TAB_PREFIX}
        value={tab}
        onChange={setTab}
        tabs={TABS.map((k) => ({
          id: k,
          label: t.tabs[k],
          count: k === 'all' ? matching.length : matching.filter((i) => i.type === k).length,
        }))}
      />

      <TabPanel idPrefix={TAB_PREFIX} id={tab}>
        <FilterBar
          search={{ label: tr('common.search'), value: q, onChange: setQ, placeholder: t.searchPlaceholder }}
          activeCount={activeCount}
          onClear={activeCount || q ? clearFilters : undefined}
          summary={tr('ui.showing', { count: rows.length, total: items.length })}
          actions={
            <Button variant="secondary" leftIcon={<Icon name="download" />} onClick={exportCsv} disabled={!rows.length}>
              {tr('ui.exportCsv')}
            </Button>
          }
        >
          <SelectField
            label={t.species}
            value={species}
            onChange={(e) => setSpecies(e.target.value)}
            options={[{ value: '', label: t.allSpecies }, ...speciesOptions.map((s) => ({ value: s, label: s }))]}
          />
          <SelectField
            label={t.grade}
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
            options={[{ value: '', label: t.allGrades }, ...GRADES.map((g) => ({ value: g, label: g }))]}
          />
          <SelectField
            label={t.location}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            options={[{ value: '', label: t.allLocations }, ...locationOptions.map((l) => ({ value: l, label: l }))]}
          />
          <SelectField
            label={t.cols.status}
            value={status}
            onChange={(e) => setStatus(e.target.value as StatusFilter)}
            options={[
              { value: '', label: t.allStatuses },
              ...STATUSES.map((s) => ({ value: s, label: s === 'held' ? t.held : copy.stockStatus[s] })),
            ]}
          />
        </FilterBar>

        <DataTable
          caption={t.title}
          minWidth={1080}
          empty={
            <EmptyState
              icon="box"
              title={items.length ? tr('ui.noMatch') : t.empty}
              text={items.length ? tr('ui.noMatchHint') : t.emptyHint}
            />
          }
        >
          <thead>
            <tr>
              <th scope="col">{t.cols.code}</th>
              <th scope="col">{t.cols.type}</th>
              <th scope="col">{t.cols.species}</th>
              <th scope="col">{t.cols.grade}</th>
              <th scope="col">{t.cols.size}</th>
              <th scope="col">{t.cols.location}</th>
              <th scope="col" className={tableStyles.num}>
                {t.cols.onHand}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t.cols.available}
              </th>
              <th scope="col">{t.cols.status}</th>
              <th scope="col" className={tableStyles.actions}>
                <span className="sr-only">{t.cols.actions}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => {
              const st = stockStatus(i);
              return (
                <tr key={i.id} className={st.tone === 'crit' ? tableStyles.rowCrit : undefined}>
                  <td>
                    <button type="button" className={tableStyles.ref} onClick={() => setDetailId(i.id)}>
                      {i.code}
                    </button>
                  </td>
                  <td>{copy.itemType[i.type]}</td>
                  <td>{i.species}</td>
                  <td>{i.grade ?? '-'}</td>
                  <td>{i.size}</td>
                  <td>{i.location}</td>
                  <td className={tableStyles.num}>{fmt(i.onHandM3)}</td>
                  <td className={tableStyles.num}>{fmt(availableM3(i))}</td>
                  <td>
                    <Badge tone={st.tone}>{copy.stockStatus[st.key]}</Badge>
                  </td>
                  <td className={tableStyles.actions}>
                    <div className={styles.rowActions}>
                      <Button size="sm" variant="secondary" onClick={() => setDetailId(i.id)}>
                        {t.view}
                      </Button>
                      {canEdit &&
                        (i.type === 'finished' ? (
                          <>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={availableM3(i) <= 0}
                              title={availableM3(i) <= 0 ? t.noneAvailable : undefined}
                              onClick={() => setReserveId(i.id)}
                            >
                              {t.reserve}
                            </Button>
                            {i.reservedM3 > 0 && (
                              <Button size="sm" variant="secondary" onClick={() => setReleaseId(i.id)}>
                                {t.release}
                              </Button>
                            )}
                          </>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => setEditId(i.id)}>
                            {t.edit}
                          </Button>
                        ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      </TabPanel>

      {detail && <ItemDetail item={detail} onClose={() => setDetailId(null)} />}
      {adding && <StockForm items={items} onSubmit={addStock} onClose={() => setAdding(false)} />}
      {editing && (
        <StockForm
          items={items}
          item={editing}
          onSubmit={(input) => editStock(editing.id, input)}
          onClose={() => setEditId(null)}
        />
      )}
      {releasing && (
        <ReleaseForm
          item={releasing}
          onSubmit={(index, qty) => releaseStock(releasing.id, index, qty)}
          onClose={() => setReleaseId(null)}
        />
      )}
      {reserving && (
        <ReserveForm
          item={reserving}
          onSubmit={(qty, ref) => reserveStock(reserving.id, qty, ref)}
          onClose={() => setReserveId(null)}
        />
      )}
    </PageBody>
  );
}
