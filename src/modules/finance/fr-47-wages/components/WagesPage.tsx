'use client';

/**
 * FR-47 · S-10.2 Wage inputs and S-04.10 Labour records.
 *
 *   Pick a week → enter one record per worker (S-18.20) → someone else approves (BR-07)
 *   → approved labour cost per m³ feeds costing (FR-46). Corrections are adjustments (BR-09).
 *
 * Privacy: wages are personal data. Only roles that pay or audit wages see this page's amounts
 * (Accountant, Owner, Auditor). Other roles with finance read access get a short explanation.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Dialog } from '@/shared/components/ui/Dialog';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Tabs } from '@/shared/components/ui/Tabs';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { addDays, companyToday, toCompanyDate } from '@/shared/lib/dates';
import { formatDate, formatLkr, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { approveWageRecords, loadWages, wagesErrorKey } from '../api/wages.api';
import type { WageData, WageRecord } from '../types/wages.types';
import {
  checkWageDeadline,
  CREWS,
  crewSummaries,
  grossPay,
  netPay,
  WAGE_ENTRY_DAYS,
  weekEnd,
  weekStart,
  type Crew,
} from '../utils/wages';

import { WageDialog } from './WageDialog';
import { WorkerDialog } from './WorkerDialog';
import styles from './Wages.module.css';

type Popup = { kind: 'add' } | { kind: 'worker' } | { kind: 'adjust'; record: WageRecord } | { kind: 'history'; record: WageRecord } | null;

export function WagesPage() {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const { user } = useSession();
  const financeC = usePermission('invoices-payments', 'C');
  const financeA = usePermission('invoices-payments', 'A');
  const canSee = financeC || financeA || user?.role === 'AUDITOR';
  const canEnter = financeC;
  const canApprove = financeA;
  const actor = { id: user?.id ?? '', name: user?.fullName ?? '' };

  const [data, setData] = useState<WageData | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);
  const [week, setWeek] = useState(() => addDays(weekStart(today), -7));
  const [tab, setTab] = useState<'records' | 'crews'>('records');
  const [crew, setCrew] = useState<'' | Crew>('');
  const [query, setQuery] = useState('');
  const [popup, setPopup] = useState<Popup>(null);
  const [message, setMessage] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!canSee) return;
    let cancelled = false;
    loadWages()
      .then((d) => !cancelled && setData(d))
      .catch((err: unknown) => !cancelled && setError(err));
    return () => {
      cancelled = true;
    };
  }, [canSee, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const workerOf = useCallback((id: string) => data?.workers.find((w) => w.id === id), [data]);
  const weekRecords = useMemo(() => (data?.records ?? []).filter((r) => r.weekStart === week), [data, week]);
  const weeks = useMemo(() => {
    const set = new Set((data?.records ?? []).map((r) => r.weekStart));
    set.add(weekStart(today));
    set.add(addDays(weekStart(today), -7));
    return [...set].sort().reverse();
  }, [data, today]);

  if (!canSee) {
    return (
      <PageBody>
        <PageHeader title={t('wages.title')} />
        <EmptyState icon="lock" title={t('wages.private.title')} text={t('wages.private.text')} />
      </PageBody>
    );
  }

  const q = query.trim().toLowerCase();
  const shown = weekRecords.filter((r) => {
    const w = workerOf(r.workerId);
    return (!crew || w?.crew === crew) && (!q || [w?.name, r.workerId].some((v) => v?.toLowerCase().includes(q)));
  });
  const gross = weekRecords.reduce((s, r) => s + grossPay(r), 0);
  const waiting = weekRecords.filter((r) => r.status === 'SUBMITTED');
  const approvable = waiting.filter((r) => (r.adjustments.at(-1)?.by ?? r.enteredBy) !== actor.name);
  const missing = (data?.workers ?? []).filter((w) => !weekRecords.some((r) => r.workerId === w.id));
  const deadline = checkWageDeadline(weekEnd(week), today);
  const summaries = crewSummaries(
    weekRecords.map((r) => ({ ...r, crew: workerOf(r.workerId)?.crew ?? 'YARD' })),
    data?.output[week] ?? {},
  );
  const lkr = (n: number) => formatLkr(n, locale);

  const done = (text: string) => {
    setMessage(text);
    setActionError('');
    reload();
  };

  async function approveAll() {
    setActionError('');
    try {
      const n = await approveWageRecords(
        approvable.map((r) => r.id),
        { ...actor, canApprove },
      );
      done(t('wages.approve.doneMsg', { count: n }));
    } catch (err) {
      setActionError(t(wagesErrorKey(err)));
    }
  }

  function actions(r: WageRecord): RowMenuItem[] {
    const items: RowMenuItem[] = [];
    if (canEnter)
      items.push({
        label: t('wages.adjust.action'),
        icon: 'edit',
        onSelect: () => setPopup({ kind: 'adjust', record: r }),
      });
    if (r.adjustments.length) {
      items.push({
        label: t('wages.history.action'),
        icon: 'clock',
        onSelect: () => setPopup({ kind: 'history', record: r }),
      });
    }
    return items;
  }

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('wages.breadcrumb') }, { label: t('wages.title') }]}
        title={t('wages.title')}
        description={t('wages.description')}
        actions={
          <>
            {canApprove && approvable.length > 0 && (
              <Button variant="secondary" leftIcon={<Icon name="check" />} onClick={approveAll}>
                {t('wages.approve.action', { count: approvable.length })}
              </Button>
            )}
            {canEnter && (
              <Button variant="secondary" leftIcon={<Icon name="users" />} onClick={() => setPopup({ kind: 'worker' })}>
                {t('wages.worker.action')}
              </Button>
            )}
            {canEnter && (
              <Button
                leftIcon={<Icon name="plus" />}
                onClick={() => setPopup({ kind: 'add' })}
                disabled={!deadline.ok || missing.length === 0}
              >
                {t('wages.add.action')}
              </Button>
            )}
          </>
        }
      />

      <div className={styles.weekBar}>
        <SelectField
          label={t('wages.field.week')}
          value={week}
          onChange={(e) => setWeek(e.target.value)}
          options={weeks.map((w) => ({
            value: w,
            label: t('wages.weekLabel', { from: formatDate(w, locale), to: formatDate(weekEnd(w), locale) }),
          }))}
        />
        {!deadline.ok && <Callout tone="warn">{t('wages.closedWeek', { days: WAGE_ENTRY_DAYS })}</Callout>}
      </div>

      <StatTiles
        label={t('ui.summary')}
        tiles={[
          {
            id: 'gross',
            label: t('wages.kpi.gross'),
            value: lkr(gross),
            hint: t('wages.kpi.records', { count: weekRecords.length }),
          },
          {
            id: 'waiting',
            label: t('wages.kpi.waiting'),
            value: waiting.length,
            tone: waiting.length ? 'warn' : 'ok',
            hint: t('wages.kpi.waitingHint'),
          },
          {
            id: 'missing',
            label: t('wages.kpi.missing'),
            value: missing.length,
            tone: missing.length ? 'warn' : 'ok',
            hint:
              missing
                .slice(0, 2)
                .map((w) => w.name)
                .join(', ') || t('wages.kpi.allIn'),
          },
          {
            id: 'perm3',
            label: t('wages.kpi.perM3'),
            value: (() => {
              const out = summaries.reduce((s, c) => s + c.outputM3, 0);
              return out ? lkr(gross / out) : '-';
            })(),
            hint: t('wages.kpi.perM3Hint'),
          },
        ]}
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
        {actionError && <Callout tone="crit">{actionError}</Callout>}
      </div>

      <Tabs
        label={t('ui.tabs')}
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'records', label: t('wages.tabs.records'), count: weekRecords.length },
          { id: 'crews', label: t('wages.tabs.crews') },
        ]}
      />

      {!data && !error && <p className={styles.muted}>{t('common.loading')}</p>}
      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {data && tab === 'records' && (
        <>
          <FilterBar
            search={{ label: t('common.search'), value: query, onChange: setQuery, placeholder: t('wages.search') }}
            onClear={
              query || crew
                ? () => {
                    setQuery('');
                    setCrew('');
                  }
                : undefined
            }
            clearLabel={t('ui.clearFilters')}
            summary={t('ui.showing', { count: shown.length, total: weekRecords.length })}
          >
            <SelectField
              label={t('wages.field.crew')}
              value={crew}
              placeholder={t('common.all')}
              onChange={(e) => setCrew(e.target.value as '' | Crew)}
              options={CREWS.map((c) => ({ value: c, label: t(`wages.crew.${c}`) }))}
            />
          </FilterBar>
          {shown.length === 0 ? (
            <EmptyState icon="users" title={t('wages.empty')} text={t('wages.emptyHint')} />
          ) : (
            <DataTable caption={t('wages.tabs.records')} minWidth={980}>
              <thead>
                <tr>
                  <th scope="col">{t('wages.field.worker')}</th>
                  <th scope="col" className={tableStyles.num}>
                    {t('wages.col.days')}
                  </th>
                  <th scope="col" className={tableStyles.num}>
                    {t('wages.col.ot')}
                  </th>
                  <th scope="col" className={tableStyles.num}>
                    {t('wages.field.gross')}
                  </th>
                  <th scope="col" className={tableStyles.num}>
                    {t('wages.col.deductions')}
                  </th>
                  <th scope="col" className={tableStyles.num}>
                    {t('wages.field.net')}
                  </th>
                  <th scope="col">{t('wages.field.status')}</th>
                  <th scope="col">
                    <span className="sr-only">{t('common.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => {
                  const w = workerOf(r.workerId);
                  return (
                    <tr key={r.id} className={r.status === 'SUBMITTED' ? tableStyles.rowWarn : undefined}>
                      <td className={styles.worker}>
                        <span className={tableStyles.strong}>{w?.name ?? r.workerId}</span>
                        <span className={tableStyles.sub}>
                          {r.workerId} · {w ? t(`wages.crew.${w.crew}`) : ''} · {w?.site}
                        </span>
                      </td>
                      <td className={tableStyles.num}>{r.daysWorked}</td>
                      <td className={tableStyles.num}>{r.otHours}</td>
                      <td className={tableStyles.num}>{lkr(grossPay(r))}</td>
                      <td className={tableStyles.num}>{lkr(r.deductions)}</td>
                      <td className={`${tableStyles.num} ${tableStyles.strong}`}>{lkr(netPay(r))}</td>
                      <td>
                        <Badge tone={r.status === 'APPROVED' ? 'ok' : 'warn'}>{t(`wages.status.${r.status}`)}</Badge>
                        <span className={tableStyles.sub}>
                          {r.status === 'APPROVED' ? r.approvedBy : r.enteredBy}
                          {r.adjustments.length > 0 && ` · ${t('wages.adjusted', { count: r.adjustments.length })}`}
                        </span>
                      </td>
                      <td className={tableStyles.actions}>
                        {actions(r).length > 0 && (
                          <RowMenu label={t('common.moreActions', { name: w?.name ?? r.id })} items={actions(r)} />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </DataTable>
          )}
        </>
      )}

      {data && tab === 'crews' && (
        <DataTable caption={t('wages.tabs.crews')} minWidth={760}>
          <thead>
            <tr>
              <th scope="col">{t('wages.field.crew')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('wages.crews.workers')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('wages.crews.days')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('wages.col.ot')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('wages.field.gross')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('wages.crews.output')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('wages.kpi.perM3')}
              </th>
            </tr>
          </thead>
          <tbody>
            {summaries.map((s) => (
              <tr key={s.crew}>
                <td className={tableStyles.strong}>{t(`wages.crew.${s.crew}`)}</td>
                <td className={tableStyles.num}>{s.workers}</td>
                <td className={tableStyles.num}>{s.days}</td>
                <td className={tableStyles.num}>{s.otHours}</td>
                <td className={tableStyles.num}>{lkr(s.gross)}</td>
                <td className={tableStyles.num}>{s.outputM3 ? `${formatNumber(s.outputM3, locale, 1)} m³` : '-'}</td>
                <td className={`${tableStyles.num} ${tableStyles.strong}`}>{s.costPerM3 ? lkr(s.costPerM3) : '-'}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}

      <p className={styles.rule}>{t('wages.ruleNote')}</p>

      {data && (popup?.kind === 'add' || popup?.kind === 'adjust') && (
        <WageDialog
          workers={data.workers}
          week={week}
          record={popup.kind === 'adjust' ? popup.record : undefined}
          takenWorkerIds={weekRecords.map((r) => r.workerId)}
          actor={actor}
          onClose={() => setPopup(null)}
          onSaved={(r) =>
            done(
              t(popup.kind === 'adjust' ? 'wages.adjust.savedMsg' : 'wages.add.savedMsg', {
                name: workerOf(r.workerId)?.name ?? r.workerId,
              }),
            )
          }
        />
      )}
      {popup?.kind === 'worker' && (
        <WorkerDialog
          onClose={() => setPopup(null)}
          onSaved={(w) => done(t('wages.worker.savedMsg', { name: w.name }))}
        />
      )}
      {popup?.kind === 'history' && (
        <HistoryDialog
          record={popup.record}
          name={workerOf(popup.record.workerId)?.name ?? ''}
          onClose={() => setPopup(null)}
        />
      )}
    </PageBody>
  );
}

function HistoryDialog({ record, name, onClose }: { record: WageRecord; name: string; onClose: () => void }) {
  const t = useT();
  const locale = useLocale();
  return (
    <Dialog open onClose={onClose} eyebrow={name} title={t('wages.history.title')} closeLabel={t('common.close')}>
      <ul className={styles.history}>
        {record.adjustments.map((a, i) => (
          <li key={`${a.at}-${i}`}>
            <strong>
              {formatDate(toCompanyDate(a.at), locale)} · {a.by}
            </strong>
            <span>{a.reason}</span>
            <span className={styles.muted}>
              {a.changes.map((c) => `${t(`wages.field.${c.field}`)}: ${c.from} → ${c.to}`).join(' · ')}
            </span>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
