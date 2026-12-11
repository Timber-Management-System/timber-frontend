'use client';

/**
 * FR-41 · S-23.1 Returns & complaints register and S-23.8 Complaint analysis.
 *
 *   New complaint (S-18.18 popup)  or  New return (S-23.3, pick the invoice lines coming back)
 *     → yard inspects returned goods (S-23.4) → resolution & credit note (S-23.5)
 *     → approval by someone else (S-23.6, BR-07) → reply to the customer (S-23.7) → close
 *
 * Every row says what has to happen next, so nobody has to open a case to know whose turn it is.
 */
import Link from 'next/link';
import { useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { Meter } from '@/shared/components/ui/Meter';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Tabs } from '@/shared/components/ui/Tabs';
import { addDays, companyToday, toCompanyDate } from '@/shared/lib/dates';
import { formatDate, formatLkr, formatNumber } from '@/shared/lib/format';
import type { CaseStatus, CaseType, LedgerCase } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useCaseAccess } from '../hooks/useCaseAccess';
import { useReturns } from '../hooks/useReturns';
import { analyseCases, isActive, isLate, nextStep } from '../utils/cases';

import { NewComplaintDialog } from './NewComplaintDialog';
import styles from './Returns.module.css';
import { CASE_STATUS_TONE, CASE_TYPE_TONE, caseHref } from './status';

type Tab = 'cases' | 'analysis';
type StatusFilter = 'ACTIVE' | 'ALL' | CaseStatus;
type Period = '30' | '90' | '365';

const STATUSES: CaseStatus[] = ['INSPECTION', 'OPEN', 'AWAITING_APPROVAL', 'RESOLVED', 'REJECTED', 'CLOSED'];

export function ReturnsPage() {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const { data, loading, error, reload } = useReturns();
  const access = useCaseAccess();

  const [tab, setTab] = useState<Tab>('cases');
  const [status, setStatus] = useState<StatusFilter>('ACTIVE');
  const [type, setType] = useState<'' | CaseType>('');
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState<Period>('90');
  const [lateOnly, setLateOnly] = useState(false);
  const [complaintOpen, setComplaintOpen] = useState(false);
  const [message, setMessage] = useState('');

  const cases = data?.cases ?? [];
  const nameOf = (code: string) => data?.customers.find((c) => c.code === code)?.name ?? code;
  const invoiceNo = (id?: string) => data?.invoices.find((i) => i.id === id)?.number;

  const inStatus = (c: LedgerCase, f: StatusFilter) =>
    f === 'ALL' ? true : f === 'ACTIVE' ? isActive(c) : c.status === f;
  const q = query.trim().toLowerCase();
  const shown = cases.filter(
    (c) =>
      inStatus(c, status) &&
      (!type || c.type === type) &&
      (!lateOnly || isLate(c, today)) &&
      (!q ||
        [c.ref, nameOf(c.customerCode), invoiceNo(c.invoiceId), c.orderRef, c.description].some((v) =>
          v?.toLowerCase().includes(q),
        )),
  );

  const count = (s: CaseStatus) => cases.filter((c) => c.status === s).length;
  const late = cases.filter((c) => isLate(c, today)).length;
  const analysis = data ? analyseCases(cases, data.creditNotes, today, addDays(today, -Number(period))) : null;

  const filterBy = (s: StatusFilter) => {
    setTab('cases');
    setLateOnly(false);
    setStatus((cur) => (cur === s ? 'ACTIVE' : s));
  };

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('returns.breadcrumb'), href: '/sales/customers' }, { label: t('returns.title') }]}
        title={t('returns.title')}
        description={t('returns.description')}
        actions={
          access.canCreate && (
            <>
              <Button variant="secondary" leftIcon={<Icon name="mail" />} onClick={() => setComplaintOpen(true)}>
                {t('returns.newComplaint')}
              </Button>
              <Link href="/sales/returns-complaints/new" className={buttonClassName({})}>
                <Icon name="plus" /> {t('returns.newReturn')}
              </Link>
            </>
          )
        }
      />

      <StatTiles
        label={t('ui.summary')}
        tiles={[
          {
            id: 'inspect',
            label: t('returns.kpi.inspection'),
            value: count('INSPECTION'),
            hint: t('returns.kpi.inspectionHint'),
            tone: count('INSPECTION') ? 'warn' : 'neutral',
            onClick: () => filterBy('INSPECTION'),
            active: tab === 'cases' && status === 'INSPECTION',
          },
          {
            id: 'resolve',
            label: t('returns.kpi.resolve'),
            value: count('OPEN'),
            hint: t('returns.kpi.resolveHint'),
            tone: count('OPEN') ? 'warn' : 'neutral',
            onClick: () => filterBy('OPEN'),
            active: tab === 'cases' && status === 'OPEN',
          },
          {
            id: 'approve',
            label: t('returns.kpi.approval'),
            value: count('AWAITING_APPROVAL'),
            hint: t('returns.kpi.approvalHint'),
            tone: count('AWAITING_APPROVAL') ? 'warn' : 'neutral',
            onClick: () => filterBy('AWAITING_APPROVAL'),
            active: tab === 'cases' && status === 'AWAITING_APPROVAL',
          },
          {
            id: 'late',
            label: t('returns.kpi.late'),
            value: late,
            hint: t('returns.kpi.lateHint'),
            tone: late ? 'crit' : 'ok',
            onClick: () => {
              setTab('cases');
              setStatus('ACTIVE');
              setLateOnly((v) => !v);
            },
            active: tab === 'cases' && lateOnly,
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
          { id: 'cases', label: t('returns.tabs.cases'), count: cases.filter(isActive).length },
          { id: 'analysis', label: t('returns.tabs.analysis') },
        ]}
      />

      {loading && <p className={styles.muted}>{t('common.loading')}</p>}
      {Boolean(error) && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {data && tab === 'cases' && (
        <>
          <FilterBar
            search={{
              label: t('common.search'),
              value: query,
              onChange: setQuery,
              placeholder: t('returns.search'),
            }}
            onClear={
              query || type || status !== 'ACTIVE' || lateOnly
                ? () => {
                    setQuery('');
                    setType('');
                    setStatus('ACTIVE');
                    setLateOnly(false);
                  }
                : undefined
            }
            clearLabel={t('ui.clearFilters')}
            summary={t('ui.showing', { count: shown.length, total: cases.length })}
          >
            <SelectField
              label={t('returns.field.status')}
              value={status}
              onChange={(e) => setStatus(e.target.value as StatusFilter)}
              options={[
                { value: 'ACTIVE', label: `${t('returns.filter.ACTIVE')} (${cases.filter(isActive).length})` },
                { value: 'ALL', label: `${t('common.all')} (${cases.length})` },
                ...STATUSES.map((s) => ({ value: s, label: `${t(`returns.status.${s}`)} (${count(s)})` })),
              ]}
            />
            <SelectField
              label={t('returns.field.type')}
              value={type}
              placeholder={t('common.all')}
              onChange={(e) => setType(e.target.value as '' | CaseType)}
              options={(['RETURN', 'COMPLAINT'] as CaseType[]).map((v) => ({
                value: v,
                label: t(`returns.type.${v}`),
              }))}
            />
          </FilterBar>

          {shown.length === 0 ? (
            <EmptyState icon="inbox" title={t('ui.noMatch')} text={t('ui.noMatchHint')} />
          ) : (
            <DataTable caption={t('returns.tabs.cases')} minWidth={980}>
              <thead>
                <tr>
                  <th scope="col">{t('returns.field.case')}</th>
                  <th scope="col">{t('returns.field.customer')}</th>
                  <th scope="col">{t('returns.field.category')}</th>
                  <th scope="col">{t('returns.field.raised')}</th>
                  <th scope="col">{t('returns.field.dueBy')}</th>
                  <th scope="col">{t('returns.field.status')}</th>
                  <th scope="col">{t('returns.field.next')}</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => {
                  const overdue = isLate(c, today);
                  const step = nextStep(c);
                  return (
                    <tr key={c.id} className={overdue ? tableStyles.rowCrit : undefined}>
                      <td>
                        <Link className={tableStyles.ref} href={caseHref(c.id)}>
                          {c.ref}
                        </Link>
                        <span className={tableStyles.sub}>
                          <Badge tone={CASE_TYPE_TONE[c.type]}>{t(`returns.type.${c.type}`)}</Badge>
                        </span>
                      </td>
                      <td>
                        <span className={tableStyles.strong}>{nameOf(c.customerCode)}</span>
                        <span className={tableStyles.sub}>{invoiceNo(c.invoiceId) ?? c.orderRef ?? '-'}</span>
                      </td>
                      <td>
                        {t(`returns.category.${c.category}`)}
                        <span className={`${tableStyles.sub} ${styles.clip}`}>{c.description}</span>
                      </td>
                      <td>
                        {formatDate(toCompanyDate(c.raisedAt), locale)}
                        <span className={tableStyles.sub}>{t(`returns.channel.${c.channel}`)}</span>
                      </td>
                      <td className={overdue ? styles.critText : undefined}>
                        {isActive(c) ? formatDate(c.dueBy, locale) : '-'}
                        {overdue && <span className={tableStyles.sub}>{t('returns.late')}</span>}
                      </td>
                      <td>
                        <Badge tone={CASE_STATUS_TONE[c.status]}>{t(`returns.status.${c.status}`)}</Badge>
                      </td>
                      <td>
                        {step === 'NONE' ? (
                          <span className={styles.muted}>-</span>
                        ) : (
                          <Link className={styles.nextLink} href={caseHref(c.id)}>
                            {t(`returns.next.${step}`)}
                            <Icon name="chevronRight" />
                          </Link>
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

      {analysis && tab === 'analysis' && (
        <>
          <div className={styles.period}>
            <SelectField
              label={t('returns.analysis.period')}
              value={period}
              onChange={(e) => setPeriod(e.target.value as Period)}
              options={(['30', '90', '365'] as Period[]).map((p) => ({
                value: p,
                label: t('returns.analysis.lastDays', { days: p }),
              }))}
            />
          </div>
          <StatTiles
            label={t('returns.tabs.analysis')}
            tiles={[
              {
                id: 'total',
                label: t('returns.analysis.total'),
                value: analysis.total,
                hint: t('returns.analysis.split', { returns: analysis.returns, complaints: analysis.complaints }),
              },
              { id: 'active', label: t('returns.analysis.active'), value: analysis.active, tone: 'warn' },
              {
                id: 'days',
                label: t('returns.analysis.avgDays'),
                value: formatNumber(analysis.avgDaysToResolve, locale, 1),
                hint: t('returns.analysis.avgDaysHint'),
              },
              {
                id: 'credited',
                label: t('returns.analysis.credited'),
                value: formatLkr(analysis.credited, locale, { compact: true }),
                tone: analysis.credited ? 'crit' : 'ok',
              },
            ]}
          />
          {analysis.total === 0 ? (
            <EmptyState icon="chart" title={t('returns.analysis.empty')} text={t('returns.analysis.emptyHint')} />
          ) : (
            <div className={styles.twoCols}>
              <section aria-labelledby="by-category" className={styles.panel}>
                <h2 id="by-category" className={styles.h3}>
                  {t('returns.analysis.byCategory')}
                </h2>
                <ul className={styles.bars}>
                  {analysis.byCategory.map((row) => (
                    <li key={row.category}>
                      <span>{t(`returns.category.${row.category}`)}</span>
                      <Meter
                        value={row.count}
                        max={analysis.byCategory[0].count}
                        label={t(`returns.category.${row.category}`)}
                        valueText={String(row.count)}
                        warnAt={101}
                        critAt={101}
                      />
                    </li>
                  ))}
                </ul>
              </section>
              <section aria-labelledby="by-customer" className={styles.panel}>
                <h2 id="by-customer" className={styles.h3}>
                  {t('returns.analysis.byCustomer')}
                </h2>
                <table className={styles.linesTable}>
                  <thead>
                    <tr>
                      <th scope="col">{t('returns.field.customer')}</th>
                      <th scope="col" className={styles.num}>
                        {t('returns.analysis.cases')}
                      </th>
                      <th scope="col" className={styles.num}>
                        {t('returns.analysis.credited')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysis.byCustomer.map((row) => (
                      <tr key={row.customerCode}>
                        <td>{nameOf(row.customerCode)}</td>
                        <td className={styles.num}>{row.count}</td>
                        <td className={styles.num}>{formatLkr(row.credited, locale)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>
          )}
        </>
      )}

      <p className={styles.rule}>{t('returns.ruleNote')}</p>

      {complaintOpen && data && (
        <NewComplaintDialog
          ledger={data}
          actor={access.actor}
          onClose={() => setComplaintOpen(false)}
          onSaved={(c) => {
            setMessage(t('returns.createdMsg', { ref: c.ref }));
            reload();
          }}
        />
      )}
    </PageBody>
  );
}
