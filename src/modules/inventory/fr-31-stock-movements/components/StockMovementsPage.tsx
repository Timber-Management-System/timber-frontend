'use client';

import { useMemo, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Badge } from '@/shared/components/ui/Badge';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Icon } from '@/shared/components/ui/Icon';
import { PageHeader } from '@/shared/components/layout/PageHeader';

import { copy } from '../copy';
import { useStockMovements } from '../hooks/useStockMovements';
import { violationText } from '../schemas/movement';
import type { MovementStatus, MovementType, StockMovement } from '../types';
import { MOVEMENT_TYPES, TONE_BY_STATUS, downloadCsv, fmt, fmtDate, signedQty } from '../utils';
import { MovementForm } from './MovementForm';
import styles from './styles.module.css';
import { StatCard, Toast } from './ui';

type Tab = 'all' | MovementType;
const TABS: Tab[] = ['all', ...MOVEMENT_TYPES];
const STATUSES: MovementStatus[] = ['posted', 'pending', 'blocked', 'rejected'];
const t = copy.page;

const noteOf = (m: StockMovement) => (m.violation ? violationText(m.violation) : m.rejected ? t.rejectedNote : '');

/** FR-31: stock movements (receive, transfer, issue, adjust, scrap). */
export function StockMovementsPage() {
  const { items, movements, notice, record, decide } = useStockMovements();
  const [tab, setTab] = useState<Tab>('all');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const rows = useMemo(
    () =>
      movements.filter(
        (m) =>
          (tab === 'all' || m.type === tab) &&
          (!status || m.status === status) &&
          (!q || `${m.id} ${m.itemCode} ${m.reference} ${m.user}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [movements, tab, status, q],
  );

  const count = (s: MovementStatus) => movements.filter((m) => m.status === s).length;
  const scrapped = movements
    .filter((m) => m.type === 'scrap' && m.status === 'posted')
    .reduce((s, m) => s + m.qtyM3, 0);

  const exportCsv = () =>
    downloadCsv(
      t.csvName,
      t.csvHeader,
      rows.map((m) => [
        m.id,
        copy.movementType[m.type],
        m.itemCode,
        m.fromLocation ?? '',
        m.toLocation ?? '',
        fmt(signedQty(m) || m.qtyM3),
        m.reference,
        m.reason,
        m.user,
        fmtDate(m.at),
        copy.movementStatus[m.status],
        noteOf(m),
      ]),
    );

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
            <Button leftIcon={<Icon name="plus" />} onClick={() => setFormOpen(true)}>
              {t.recordMovement}
            </Button>
          </>
        }
      />

      <div className={styles.stats}>
        <StatCard
          label={t.stats.posted}
          value={count('posted')}
          unit={t.stats.postedUnit}
          foot={t.stats.postedFoot}
          icon="check"
        />
        <StatCard
          label={t.stats.pending}
          value={count('pending')}
          unit={count('pending') === 1 ? t.stats.entry : t.stats.entries}
          foot={t.stats.pendingFoot}
          icon="info"
          tone="amber"
        />
        <StatCard
          label={t.stats.blocked}
          value={count('blocked')}
          unit={count('blocked') === 1 ? t.stats.entry : t.stats.entries}
          foot={t.stats.blockedFoot}
          icon="blocked"
          tone="crit"
        />
        <StatCard label={t.stats.scrapped} value={fmt(scrapped)} unit="m³" foot={t.stats.scrappedFoot} icon="axe" />
      </div>

      <section className={styles.card} aria-label={t.tableLabel}>
        <div className={styles.toolbar}>
          <div className={styles.seg} role="group" aria-label={t.cols.type}>
            {TABS.map((k) => (
              <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>
                {k === 'all' ? t.allMovements : copy.movementType[k]}
              </button>
            ))}
          </div>
          <span className={styles.spacer} />
          <label className={styles.searchField}>
            <Icon name="search" />
            <span className={styles.srOnly}>{t.searchPlaceholder}</span>
            <input placeholder={t.searchPlaceholder} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <select
            className={styles.select}
            aria-label={t.cols.status}
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">{t.allStatuses}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {copy.movementStatus[s]}
              </option>
            ))}
          </select>
        </div>

        <DataTable caption={t.title} minWidth={980}>
            <thead>
              <tr>
                <th scope="col">{t.cols.id}</th>
                <th scope="col">{t.cols.type}</th>
                <th scope="col">{t.cols.item}</th>
                <th scope="col">{t.cols.fromTo}</th>
                <th scope="col" className={tableStyles.num}>{t.cols.qty}</th>
                <th scope="col">{t.cols.refReason}</th>
                <th scope="col">{t.cols.user}</th>
                <th scope="col">{t.cols.date}</th>
                <th scope="col">{t.cols.status}</th>
                <th scope="col" className={tableStyles.num}>{t.cols.actions}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => {
                const sq = signedQty(m);
                const note = noteOf(m);
                return (
                  <tr key={m.id} className={m.status === 'blocked' ? tableStyles.rowCrit : undefined}>
                    <td className={tableStyles.mono}>{m.id}</td>
                    <td>{copy.movementType[m.type]}</td>
                    <td className={tableStyles.mono}>{m.itemCode}</td>
                    <td>
                      {m.fromLocation ?? '-'} → {m.toLocation ?? '-'}
                    </td>
                    <td className={tableStyles.num}>
                      {sq > 0 ? '+' : ''}
                      {fmt(sq || m.qtyM3)}
                    </td>
                    <td>
                      {m.reference && <span className={styles.mono}>{m.reference}</span>}
                      {m.reference && m.reason ? ' · ' : ''}
                      {m.reason}
                      {!m.reference && !m.reason && '-'}
                      {note && <div className={styles.hint}>{note}</div>}
                    </td>
                    <td>{m.user}</td>
                    <td className={`${styles.num} ${styles.nowrap}`}>{fmtDate(m.at)}</td>
                    <td>
                      <Badge tone={TONE_BY_STATUS[m.status]}>{copy.movementStatus[m.status]}</Badge>
                    </td>
                    <td className={tableStyles.actions}>
                      {m.status === 'pending' ? (
                        <div className={styles.rowActions}>
                          <Button
                            size="sm"
                            variant="secondary"
                            leftIcon={<Icon name="check" />}
                            onClick={() => decide(m.id, true)}
                          >
                            {t.approve}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => decide(m.id, false)}>
                            {t.reject}
                          </Button>
                        </div>
                      ) : (
                        <div className={`${styles.rowActions} ${styles.hint}`}>-</div>
                      )}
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
        </DataTable>
        <div className={styles.tableFoot}>
          <span>{t.footCount(rows.length, movements.length)}</span>
          <span>{t.sampleData}</span>
        </div>
      </section>

      {formOpen && <MovementForm items={items} onSubmit={record} onClose={() => setFormOpen(false)} />}
      {notice && <Toast message={notice.message} tone={notice.tone} />}
    </div>
  );
}
