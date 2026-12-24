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
import { formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useMovementCopy } from '../copy';
import { useStockMovements } from '../hooks/useStockMovements';
import type { MovementStatus, MovementType, StockMovement } from '../types';
import { MOVEMENT_TYPES, TONE_BY_STATUS, fmt, signedQty } from '../utils';
import { MovementForm } from './MovementForm';
import styles from './styles.module.css';

type Tab = 'all' | MovementType;
const TABS: Tab[] = ['all', ...MOVEMENT_TYPES];
const STATUSES: MovementStatus[] = ['posted', 'pending', 'blocked', 'rejected'];
const TAB_PREFIX = 'movement-type';
const AREA = 'inventory';
const NOTICE_TONE = { ok: 'ok', warn: 'warn', critical: 'crit' } as const;

/** FR-31: stock movements (receive, transfer, issue, adjust, scrap). */
export function StockMovementsPage() {
  const tr = useT();
  const locale = useLocale();
  const copy = useMovementCopy();
  const t = copy.page;
  const canRecord = usePermission(AREA, 'C');
  const canApprove = usePermission(AREA, 'A');
  const { items, movements, notice, loadError, record, decide } = useStockMovements();
  const [tab, setTab] = useState<Tab>('all');
  const [status, setStatus] = useState<MovementStatus | ''>('');
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const noteOf = (m: StockMovement) => (m.violation ? copy.violation(m.violation) : m.rejected ? t.rejectedNote : '');

  /** Every filter except the type tab, so each tab can show how many entries it would list. */
  const matching = useMemo(() => {
    const term = q.trim().toLowerCase();
    return movements.filter(
      (m) =>
        (!status || m.status === status) &&
        (!term || `${m.id} ${m.itemCode} ${m.reference} ${m.reason} ${m.user}`.toLowerCase().includes(term)),
    );
  }, [movements, status, q]);
  const rows = useMemo(() => matching.filter((m) => tab === 'all' || m.type === tab), [matching, tab]);

  const count = (s: MovementStatus) => movements.filter((m) => m.status === s).length;
  const scrapped = movements
    .filter((m) => m.type === 'scrap' && m.status === 'posted')
    .reduce((s, m) => s + m.qtyM3, 0);
  const showStatus = (next: MovementStatus) => {
    setTab('all');
    setStatus(status === next ? '' : next);
  };
  const clearFilters = () => {
    setStatus('');
    setQ('');
  };

  const exportCsv = () =>
    downloadCsv(
      t.csvName,
      [
        t.cols.id,
        t.cols.type,
        t.cols.item,
        t.cols.from,
        t.cols.to,
        t.cols.qty,
        t.cols.reference,
        t.cols.reason,
        t.cols.user,
        t.cols.date,
        t.cols.status,
        t.cols.note,
      ],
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
        formatDateTime(m.at, locale),
        copy.movementStatus[m.status],
        noteOf(m),
      ]),
    );

  return (
    <PageBody>
      <PageHeader
        title={t.title}
        description={t.subtitle}
        actions={
          canRecord && (
            <Button leftIcon={<Icon name="plus" />} onClick={() => setFormOpen(true)}>
              {t.recordMovement}
            </Button>
          )
        }
      />

      {notice && (
        <div className={styles.notice} aria-live="polite">
          <Callout tone={NOTICE_TONE[notice.tone]}>{notice.message}</Callout>
        </div>
      )}

      {loadError && <Callout tone="crit">{loadError}</Callout>}

      <StatTiles
        label={tr('ui.summary')}
        tiles={[
          {
            id: 'posted',
            label: t.stats.posted,
            value: count('posted'),
            unit: t.stats.postedUnit,
            hint: t.stats.postedFoot,
            icon: 'check',
            tone: 'ok',
            onClick: () => showStatus('posted'),
            active: status === 'posted',
          },
          {
            id: 'pending',
            label: t.stats.pending,
            value: count('pending'),
            unit: t.stats.entries,
            hint: t.stats.pendingFoot,
            icon: 'clock',
            tone: count('pending') ? 'warn' : 'neutral',
            onClick: () => showStatus('pending'),
            active: status === 'pending',
          },
          {
            id: 'blocked',
            label: t.stats.blocked,
            value: count('blocked'),
            unit: t.stats.entries,
            hint: t.stats.blockedFoot,
            icon: 'blocked',
            tone: count('blocked') ? 'crit' : 'neutral',
            onClick: () => showStatus('blocked'),
            active: status === 'blocked',
          },
          {
            id: 'scrapped',
            label: t.stats.scrapped,
            value: fmt(scrapped),
            unit: 'm³',
            hint: t.stats.scrappedFoot,
            icon: 'axe',
            onClick: () => {
              const on = tab === 'scrap' && status === 'posted';
              setTab(on ? 'all' : 'scrap');
              setStatus(on ? '' : 'posted');
            },
            active: tab === 'scrap' && status === 'posted',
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
          label: k === 'all' ? t.allMovements : copy.movementType[k],
          count: k === 'all' ? matching.length : matching.filter((m) => m.type === k).length,
        }))}
      />

      <TabPanel idPrefix={TAB_PREFIX} id={tab}>
        <FilterBar
          search={{ label: tr('common.search'), value: q, onChange: setQ, placeholder: t.searchPlaceholder }}
          activeCount={status ? 1 : 0}
          onClear={status || q ? clearFilters : undefined}
          summary={tr('ui.showing', { count: rows.length, total: movements.length })}
          actions={
            <Button variant="secondary" leftIcon={<Icon name="download" />} onClick={exportCsv} disabled={!rows.length}>
              {t.exportCsv}
            </Button>
          }
        >
          <SelectField
            label={t.cols.status}
            value={status}
            onChange={(e) => setStatus(e.target.value as MovementStatus | '')}
            options={[
              { value: '', label: t.allStatuses },
              ...STATUSES.map((s) => ({ value: s, label: copy.movementStatus[s] })),
            ]}
          />
        </FilterBar>

        <DataTable
          caption={t.title}
          minWidth={960}
          empty={
            <EmptyState
              icon="clipboard"
              title={movements.length ? tr('ui.noMatch') : t.empty}
              text={movements.length ? tr('ui.noMatchHint') : t.emptyHint}
            />
          }
        >
          <thead>
            <tr>
              <th scope="col">{t.cols.id}</th>
              <th scope="col">{t.cols.type}</th>
              <th scope="col">{t.cols.item}</th>
              <th scope="col">{t.cols.fromTo}</th>
              <th scope="col" className={tableStyles.num}>
                {t.cols.qty}
              </th>
              <th scope="col">{t.cols.refReason}</th>
              <th scope="col">{t.cols.dateUser}</th>
              <th scope="col">{t.cols.status}</th>
              {canApprove && (
                <th scope="col" className={tableStyles.actions}>
                  <span className="sr-only">{t.cols.actions}</span>
                </th>
              )}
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
                    {note && <span className={tableStyles.sub}>{note}</span>}
                  </td>
                  <td>
                    <span className={styles.when}>{formatDateTime(m.at, locale)}</span>
                    <span className={tableStyles.sub}>{m.user}</span>
                  </td>
                  <td>
                    <Badge tone={TONE_BY_STATUS[m.status]}>{copy.movementStatus[m.status]}</Badge>
                  </td>
                  {canApprove && (
                    <td className={tableStyles.actions}>
                      {m.status === 'pending' && (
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
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      </TabPanel>

      {formOpen && <MovementForm items={items} onSubmit={record} onClose={() => setFormOpen(false)} />}
    </PageBody>
  );
}
