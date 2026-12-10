'use client';

import { useMemo, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { StatCard } from '@/shared/components/ui/StatCard';

import { copy } from '../copy';
import { useStockLines } from '../hooks/useStockLines';
import type { ItemType } from '../types';
import { GRADES, ITEM_TYPES, availableM3, downloadCsv, fmt, stockStatus } from '../utils';
import { ItemDetail } from './ItemDetail';
import { ReleaseForm } from './ReleaseForm';
import { ReserveForm } from './ReserveForm';
import { StockForm } from './StockForm';
import styles from './styles.module.css';
import { Toast } from './ui';

type Tab = 'all' | ItemType;
const TABS: Tab[] = ['all', ...ITEM_TYPES];
const t = copy.page;

/** FR-30: stock by species, grade, size and storage location. */
export function StockByLocationPage() {
  const { items, notice, addStock, editStock, reserveStock, releaseStock } = useStockLines();
  const [tab, setTab] = useState<Tab>('all');
  const [species, setSpecies] = useState('');
  const [grade, setGrade] = useState('');
  const [location, setLocation] = useState('');
  const [q, setQ] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [reserveId, setReserveId] = useState<string | null>(null);
  const [releaseId, setReleaseId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const rows = useMemo(
    () =>
      items.filter(
        (i) =>
          (tab === 'all' || i.type === tab) &&
          (!species || i.species === species) &&
          (!grade || i.grade === grade) &&
          (!location || i.location === location) &&
          (!q || `${i.code} ${i.species} ${i.size}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [items, tab, species, grade, location, q],
  );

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

  const exportCsv = () =>
    downloadCsv(
      t.csvName,
      t.csvHeader,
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
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: copy.home, href: '/dashboard' }, { label: copy.kicker }, { label: t.title }]}
        title={t.title}
        description={t.subtitle}
        actions={
          <>
            <Button variant="secondary" leftIcon={<Icon name="download" />} onClick={exportCsv}>
              {t.exportCsv}
            </Button>
            <Button leftIcon={<Icon name="plus" />} onClick={() => setAdding(true)}>
              {t.addStock}
            </Button>
          </>
        }
      />

      {/* Stock statistics */}
      <div className={styles.stats}>
        <StatCard
          title={t.stats.logs}
          value={stats.logs}
          unit={t.stats.logsUnit}
          subtitle={t.stats.logsFoot}
          icon={<Icon name="tree" size={18} />}
          tone="neutral"
        />

        <StatCard
          title={t.stats.finished}
          value={fmt(stats.finished)}
          unit="m³"
          subtitle={t.stats.finishedFoot}
          icon={<Icon name="box" size={18} />}
          tone="success"
        />

        <StatCard
          title={t.stats.reserved}
          value={fmt(stats.reserved)}
          unit="m³"
          subtitle={t.stats.reservedFoot}
          icon={<Icon name="clipboard" size={18} />}
          tone="warning"
        />

        <StatCard
          title={t.stats.low}
          value={stats.low}
          unit={stats.low === 1 ? t.stats.item : t.stats.items}
          subtitle={t.stats.lowFoot}
          icon={<Icon name="warning" size={18} />}
          tone="danger"
        />
      </div>

      <section className={styles.card} aria-label={t.tableLabel}>
        <div className={styles.toolbar}>
          <div className={styles.seg} role="group" aria-label={t.cols.type}>
            {TABS.map((k) => (
              <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>
                {t.tabs[k]}
              </button>
            ))}
          </div>

          <span className={styles.spacer} />

          <label className={styles.searchField}>
            <Icon name="search" />
            <span className={styles.srOnly}>{t.searchLabel}</span>
            <input
              placeholder={t.searchPlaceholder}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>

          <select
            className={styles.select}
            aria-label={t.species}
            value={species}
            onChange={(e) => setSpecies(e.target.value)}
          >
            <option value="">{t.allSpecies}</option>
            {speciesOptions.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>

          <select
            className={styles.select}
            aria-label={t.grade}
            value={grade}
            onChange={(e) => setGrade(e.target.value)}
          >
            <option value="">{t.allGrades}</option>
            {GRADES.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>

          <select
            className={styles.select}
            aria-label={t.location}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          >
            <option value="">{t.allLocations}</option>
            {locationOptions.map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>{t.cols.code}</th>
                <th>{t.cols.type}</th>
                <th>{t.cols.species}</th>
                <th>{t.cols.grade}</th>
                <th>{t.cols.size}</th>
                <th>{t.cols.location}</th>
                <th className={styles.right}>{t.cols.onHand}</th>
                <th className={styles.right}>{t.cols.available}</th>
                <th>{t.cols.status}</th>
                <th className={styles.right}>{t.cols.actions}</th>
              </tr>
            </thead>

            <tbody>
              {rows.map((i) => {
                const st = stockStatus(i);

                return (
                  <tr key={i.id} className={st.tone === 'crit' ? styles.rowCritical : undefined}>
                    <td className={styles.mono}>{i.code}</td>
                    <td>{copy.itemType[i.type]}</td>
                    <td>{i.species}</td>
                    <td>{i.grade ?? '—'}</td>
                    <td>{i.size}</td>
                    <td>{i.location}</td>
                    <td className={`${styles.right} ${styles.num}`}>{fmt(i.onHandM3)}</td>
                    <td className={`${styles.right} ${styles.num}`}>{fmt(availableM3(i))}</td>
                    <td>
                      <Badge tone={st.tone}>{copy.stockStatus[st.key]}</Badge>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <Button size="sm" variant="secondary" onClick={() => setDetailId(i.id)}>
                          {t.view}
                        </Button>

                        {i.type === 'finished' ? (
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
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setReleaseId(i.id)}
                              >
                                {t.release}
                              </Button>
                            )}
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setEditId(i.id)}
                          >
                            {t.edit}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}

              {rows.length === 0 && (
                <tr>
                  <td colSpan={10}>
                    <div className={styles.empty}>{t.empty}</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className={styles.tableFoot}>
          <span>{t.footCount(rows.length, items.length)}</span>
          <span>{t.sampleData}</span>
        </div>
      </section>

      {detail && <ItemDetail item={detail} onClose={() => setDetailId(null)} />}

      {adding && (
        <StockForm items={items} onSubmit={addStock} onClose={() => setAdding(false)} />
      )}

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

      {notice && <Toast message={notice} />}
    </div>
  );
}