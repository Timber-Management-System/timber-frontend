'use client';

/**
 * FR-40 · S-08.9 Credit control & receivables (sequence diagram H, BR-08).
 *
 *   Customers tab   every customer against their credit limit, the ones that need action first
 *   Ageing tab      what is owed by how late it is (current, 1–30, 31–60, 61–90, 90+ days)
 *   Overrides tab   requests to go over the limit for one order (S-18.17), approved by someone else (BR-07)
 *
 * Opening a customer shows their statement (S-08.25) and credit history.
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
import { Meter } from '@/shared/components/ui/Meter';
import { RowMenu, type RowMenuItem } from '@/shared/components/ui/RowMenu';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Tabs } from '@/shared/components/ui/Tabs';
import { companyToday, toCompanyDate } from '@/shared/lib/dates';
import { formatDate, formatLkr, formatPercent } from '@/shared/lib/format';
import { AGEING_BUCKETS, roundLkr, type AgeingBucket } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useCreditControl } from '../hooks/useCreditControl';
import { creditRows, NEAR_LIMIT_PERCENT, STANDING_ORDER, type CreditRow, type CreditStanding } from '../utils/credit';

import styles from './CreditControl.module.css';
import { CreditPopups, useCreditAccess, type CreditPopup } from './CreditPopups';
import { APPROVAL_TONE, customerCreditHref, STANDING_TONE } from './status';

type Tab = 'customers' | 'ageing' | 'overrides';
type StandingFilter = 'ALL' | 'ACTION' | CreditStanding;

const needsAction = (s: CreditStanding) => s !== 'OK';

export function CreditControlPage() {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const router = useRouter();
  const { data, loading, error, reload } = useCreditControl();
  const access = useCreditAccess();

  const [tab, setTab] = useState<Tab>('customers');
  const [standing, setStanding] = useState<StandingFilter>('ALL');
  const [query, setQuery] = useState('');
  const [popup, setPopup] = useState<CreditPopup>(null);
  const [message, setMessage] = useState('');

  const lkr = (n: number) => formatLkr(n, locale);
  const compact = (n: number) => formatLkr(n, locale, { compact: true });
  const ledger = data?.ledger;
  const nameOf = (code: string) => ledger?.customers.find((c) => c.code === code)?.name ?? code;

  const rows = useMemo(() => (ledger ? creditRows(ledger, today) : []), [ledger, today]);
  const q = query.trim().toLowerCase();
  const matchesText = (code: string, ...texts: (string | undefined)[]) =>
    !q || [nameOf(code), code, ...texts].some((v) => v?.toLowerCase().includes(q));
  const inStanding = (s: CreditStanding, f: StandingFilter) =>
    f === 'ALL' ? true : f === 'ACTION' ? needsAction(s) : s === f;

  const shownRows = rows.filter((r) => inStanding(r.standing, standing) && matchesText(r.customer.code));
  const ageingRows = rows.filter((r) => r.outstanding > 0 && matchesText(r.customer.code));
  const overrides = (ledger?.overrides ?? []).filter((o) => matchesText(o.customerCode, o.orderRef, o.requestedBy));
  const pending = (ledger?.overrides ?? []).filter((o) => o.status === 'PENDING');

  const receivables = rows.reduce((s, r) => s + r.outstanding, 0);
  const overdue = rows.reduce((s, r) => s + r.overdue, 0);
  const overdueCustomers = rows.filter((r) => r.overdue > 0).length;
  const overLimit = rows.filter((r) => r.standing === 'OVER_LIMIT').length;
  const onHold = rows.filter((r) => r.standing === 'ON_HOLD').length;
  const ageingTotals = Object.fromEntries(
    AGEING_BUCKETS.map((b) => [b, roundLkr(rows.reduce((s, r) => s + r.ageing[b], 0))]),
  ) as Record<AgeingBucket, number>;
  const lateShare = receivables > 0 ? ((ageingTotals.D61_90 + ageingTotals.D90_PLUS) / receivables) * 100 : 0;

  const open = (next: CreditPopup) => {
    setMessage('');
    setPopup(next);
  };
  const done = (text: string) => {
    setMessage(text);
    reload();
  };
  const toggleStanding = (f: StandingFilter) => {
    setTab('customers');
    setStanding((cur) => (cur === f ? 'ALL' : f));
  };

  function customerActions(r: CreditRow): RowMenuItem[] {
    const c = r.customer;
    const items: RowMenuItem[] = [
      {
        label: t('creditControl.openStatement'),
        icon: 'file',
        onSelect: () => router.push(customerCreditHref(c.code)),
      },
    ];
    if (access.canRemind && r.outstanding > 0) {
      items.push({
        label: t('creditControl.remind.action'),
        icon: 'mail',
        onSelect: () => open({ kind: 'remind', customer: c }),
      });
    }
    if (access.canRequest && !c.onHold) {
      items.push({
        label: t('creditControl.override.action'),
        icon: 'shield',
        onSelect: () => open({ kind: 'override', customerCode: c.code }),
      });
    }
    if (access.canLimit) {
      items.push({
        label: t('creditControl.limit.title'),
        icon: 'sliders',
        onSelect: () => open({ kind: 'limit', customer: c, exposure: r.exposure }),
      });
    }
    if (access.canHold) {
      items.push(
        c.onHold
          ? {
              label: t('creditControl.release.action'),
              icon: 'check',
              onSelect: () => open({ kind: 'release', customer: c }),
            }
          : {
              label: t('creditControl.hold.action'),
              icon: 'blocked',
              danger: true,
              onSelect: () => open({ kind: 'hold', customer: c }),
            },
      );
    }
    return items;
  }

  const hasFilters = Boolean(query) || standing !== 'ALL';
  const summary =
    data &&
    (tab === 'customers'
      ? t('ui.showing', { count: shownRows.length, total: rows.length })
      : tab === 'ageing'
        ? t('ui.showing', { count: ageingRows.length, total: rows.filter((r) => r.outstanding > 0).length })
        : t('ui.showing', { count: overrides.length, total: ledger?.overrides.length ?? 0 }));

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[
          { label: t('creditControl.breadcrumb'), href: '/sales/customers' },
          { label: t('creditControl.title') },
        ]}
        title={t('creditControl.title')}
        description={t('creditControl.description')}
        actions={
          access.canRequest && (
            <Button leftIcon={<Icon name="shield" />} onClick={() => open({ kind: 'override' })}>
              {t('creditControl.override.action')}
            </Button>
          )
        }
      />

      <StatTiles
        label={t('ui.summary')}
        tiles={[
          {
            id: 'receivables',
            label: t('creditControl.kpi.receivables'),
            value: compact(receivables),
            hint: t('creditControl.kpi.lateShare', { percent: formatPercent(lateShare, locale) }),
          },
          {
            id: 'overdue',
            label: t('creditControl.kpi.overdue'),
            value: compact(overdue),
            hint: t('creditControl.kpi.overdueHint', { count: overdueCustomers }),
            tone: overdue > 0 ? 'crit' : 'ok',
            onClick: () => toggleStanding('ACTION'),
            active: tab === 'customers' && standing === 'ACTION',
          },
          {
            id: 'over',
            label: t('creditControl.kpi.overLimit'),
            value: overLimit,
            hint: t('creditControl.kpi.onHold', { count: onHold }),
            tone: overLimit || onHold ? 'warn' : 'ok',
            onClick: () => toggleStanding('OVER_LIMIT'),
            active: tab === 'customers' && standing === 'OVER_LIMIT',
          },
          {
            id: 'pending',
            label: t('creditControl.kpi.pending'),
            value: pending.length,
            hint: t('creditControl.kpi.pendingHint'),
            tone: pending.length ? 'warn' : 'neutral',
            onClick: () => setTab('overrides'),
            active: tab === 'overrides',
          },
        ]}
      />

      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      <Tabs
        label={t('ui.tabs')}
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'customers', label: t('creditControl.tabs.customers'), count: rows.length },
          { id: 'ageing', label: t('creditControl.tabs.ageing') },
          { id: 'overrides', label: t('creditControl.tabs.overrides'), count: pending.length || undefined },
        ]}
      />

      <FilterBar
        search={{
          label: t('common.search'),
          value: query,
          onChange: setQuery,
          placeholder: t(tab === 'overrides' ? 'creditControl.searchOverrides' : 'creditControl.searchCustomers'),
        }}
        onClear={
          hasFilters
            ? () => {
                setQuery('');
                setStanding('ALL');
              }
            : undefined
        }
        clearLabel={t('ui.clearFilters')}
        summary={summary}
      >
        {tab === 'customers' && (
          <SelectField
            label={t('creditControl.field.standing')}
            value={standing}
            onChange={(e) => setStanding(e.target.value as StandingFilter)}
            options={(['ALL', 'ACTION', ...STANDING_ORDER] as StandingFilter[]).map((f) => ({
              value: f,
              label: `${t(`creditControl.standing.${f}`)} (${rows.filter((r) => inStanding(r.standing, f)).length})`,
            }))}
          />
        )}
      </FilterBar>

      {loading && <p className={styles.muted}>{t('common.loading')}</p>}
      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {ledger &&
        tab === 'customers' &&
        (shownRows.length === 0 ? (
          <EmptyState icon="users" title={t('ui.noMatch')} text={t('ui.noMatchHint')} />
        ) : (
          <DataTable caption={t('creditControl.tabs.customers')} minWidth={940}>
            <thead>
              <tr>
                <th scope="col">{t('creditControl.field.customer')}</th>
                <th scope="col" className={tableStyles.num}>
                  {t('creditControl.field.limit')}
                </th>
                <th scope="col">{t('creditControl.field.used')}</th>
                <th scope="col" className={tableStyles.num}>
                  {t('creditControl.field.available')}
                </th>
                <th scope="col" className={tableStyles.num}>
                  {t('creditControl.field.overdue')}
                </th>
                <th scope="col">{t('creditControl.field.standing')}</th>
                <th scope="col">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shownRows.map((r) => (
                <tr
                  key={r.customer.code}
                  className={
                    r.standing === 'ON_HOLD' || r.standing === 'OVER_LIMIT'
                      ? tableStyles.rowCrit
                      : r.standing === 'NEAR_LIMIT'
                        ? tableStyles.rowWarn
                        : undefined
                  }
                >
                  <td>
                    <Link className={styles.nameLink} href={customerCreditHref(r.customer.code)}>
                      {r.customer.name}
                    </Link>
                    <span className={tableStyles.sub}>
                      {r.customer.code} · {t('creditControl.termsDays', { days: r.customer.paymentTermsDays })}
                    </span>
                  </td>
                  <td className={tableStyles.num}>
                    {r.customer.creditLimit > 0 ? lkr(r.customer.creditLimit) : t('creditControl.cashOnly')}
                  </td>
                  <td className={styles.meterCell}>
                    <Meter
                      value={r.exposure}
                      max={r.customer.creditLimit}
                      label={t('creditControl.usedLabel', { name: r.customer.name })}
                      valueText={r.customer.creditLimit > 0 ? `${Math.round(r.usedPercent)}%` : compact(r.exposure)}
                      warnAt={NEAR_LIMIT_PERCENT}
                    />
                    <span className={tableStyles.sub}>
                      {t('creditControl.exposureOf', { amount: compact(r.exposure) })}
                    </span>
                  </td>
                  <td className={`${tableStyles.num} ${r.available < 0 ? styles.critText : ''}`}>{lkr(r.available)}</td>
                  <td className={tableStyles.num}>
                    <span className={r.overdue > 0 ? tableStyles.strong : undefined}>{lkr(r.overdue)}</span>
                    {r.oldestOverdueDays > 0 && (
                      <span className={tableStyles.sub}>
                        {t('creditControl.daysOverdue', { days: r.oldestOverdueDays })}
                      </span>
                    )}
                  </td>
                  <td>
                    <Badge tone={STANDING_TONE[r.standing]}>{t(`creditControl.standing.${r.standing}`)}</Badge>
                    {r.customer.onHold && r.customer.holdReason && (
                      <span className={tableStyles.sub}>{r.customer.holdReason}</span>
                    )}
                  </td>
                  <td className={tableStyles.actions}>
                    <RowMenu label={t('common.moreActions', { name: r.customer.name })} items={customerActions(r)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        ))}

      {ledger &&
        tab === 'ageing' &&
        (ageingRows.length === 0 ? (
          <EmptyState icon="chart" title={t('creditControl.ageing.empty')} text={t('ui.noMatchHint')} />
        ) : (
          <DataTable caption={t('creditControl.tabs.ageing')} minWidth={900}>
            <thead>
              <tr>
                <th scope="col">{t('creditControl.field.customer')}</th>
                {AGEING_BUCKETS.map((b) => (
                  <th key={b} scope="col" className={tableStyles.num}>
                    {t(`creditControl.ageing.${b}`)}
                  </th>
                ))}
                <th scope="col" className={tableStyles.num}>
                  {t('creditControl.field.total')}
                </th>
              </tr>
            </thead>
            <tbody>
              {ageingRows.map((r) => (
                <tr key={r.customer.code} className={r.ageing.D90_PLUS > 0 ? tableStyles.rowCrit : undefined}>
                  <td>
                    <Link className={styles.nameLink} href={customerCreditHref(r.customer.code)}>
                      {r.customer.name}
                    </Link>
                  </td>
                  {AGEING_BUCKETS.map((b) => (
                    <td
                      key={b}
                      className={`${tableStyles.num} ${(b === 'D61_90' || b === 'D90_PLUS') && r.ageing[b] > 0 ? styles.critText : ''}`}
                    >
                      {r.ageing[b] > 0 ? lkr(r.ageing[b]) : '—'}
                    </td>
                  ))}
                  <td className={`${tableStyles.num} ${tableStyles.strong}`}>{lkr(r.outstanding)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{t('creditControl.field.total')}</th>
                {AGEING_BUCKETS.map((b) => (
                  <td key={b} className={`${tableStyles.num} ${tableStyles.strong}`}>
                    {lkr(ageingRows.reduce((s, r) => s + r.ageing[b], 0))}
                  </td>
                ))}
                <td className={`${tableStyles.num} ${tableStyles.strong}`}>
                  {lkr(ageingRows.reduce((s, r) => s + r.outstanding, 0))}
                </td>
              </tr>
            </tfoot>
          </DataTable>
        ))}

      {ledger &&
        tab === 'overrides' &&
        (overrides.length === 0 ? (
          <EmptyState
            icon="shield"
            title={t('creditControl.override.empty')}
            text={t('creditControl.override.emptyHint')}
          />
        ) : (
          <DataTable caption={t('creditControl.tabs.overrides')} minWidth={980}>
            <thead>
              <tr>
                <th scope="col">{t('creditControl.field.order')}</th>
                <th scope="col">{t('creditControl.field.customer')}</th>
                <th scope="col" className={tableStyles.num}>
                  {t('creditControl.field.amount')}
                </th>
                <th scope="col">{t('creditControl.field.reason')}</th>
                <th scope="col">{t('creditControl.field.requested')}</th>
                <th scope="col">{t('creditControl.field.status')}</th>
                <th scope="col">
                  <span className="sr-only">{t('common.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {overrides.map((o) => {
                const own = access.isOwnRequest(o);
                return (
                  <tr key={o.id} className={o.status === 'PENDING' ? tableStyles.rowWarn : undefined}>
                    <td className={tableStyles.mono}>{o.orderRef}</td>
                    <td className={tableStyles.strong}>
                      <Link className={styles.nameLink} href={customerCreditHref(o.customerCode)}>
                        {nameOf(o.customerCode)}
                      </Link>
                    </td>
                    <td className={`${tableStyles.num} ${tableStyles.strong}`}>{lkr(o.amount)}</td>
                    <td className={styles.reason}>
                      {o.reason}
                      {o.decisionNote && (
                        <span className={tableStyles.sub}>
                          {o.decidedBy}: {o.decisionNote}
                        </span>
                      )}
                    </td>
                    <td>
                      {o.requestedBy}
                      <span className={tableStyles.sub}>{formatDate(toCompanyDate(o.requestedAt), locale)}</span>
                    </td>
                    <td>
                      <Badge tone={APPROVAL_TONE[o.status]}>{t(`creditControl.approval.${o.status}`)}</Badge>
                    </td>
                    <td className={tableStyles.actions}>
                      {o.status === 'PENDING' && access.canDecide && !own && (
                        <span className={styles.decide}>
                          <Button size="sm" onClick={() => open({ kind: 'approve', request: o })}>
                            {t('common.approve')}
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => open({ kind: 'reject', request: o })}>
                            {t('common.reject')}
                          </Button>
                        </span>
                      )}
                      {o.status === 'PENDING' && access.canDecide && own && (
                        <span className={tableStyles.sub}>{t('creditControl.decide.ownRequest')}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        ))}

      <p className={styles.rule}>{t('creditControl.ruleNote')}</p>

      {ledger && <CreditPopups popup={popup} ledger={ledger} onClose={() => setPopup(null)} onDone={done} />}
    </PageBody>
  );
}
