'use client';

/**
 * FR-53 · S-11.5 Sales, receivables & customer report.
 *
 * Built from the shared customer ledger, so every number here matches invoicing (FR-39) and credit
 * control (FR-40). Sales are invoices issued in the chosen period (excluding VAT); receivables
 * (outstanding, overdue, ageing) are as of today. The period, breakdown and invoice filters are
 * kept in the address, so a filtered view can be shared and the Back button works.
 */
import Link from 'next/link';
import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { PeriodSelect } from '@/shared/components/ui/PeriodSelect';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Tabs } from '@/shared/components/ui/Tabs';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatLkr, formatNumber } from '@/shared/lib/format';
import { PERIODS, periodRange, type Period } from '@/shared/lib/period';
import { AGEING_BUCKETS, type AgeingBucket } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useSalesReport } from '../hooks/useSalesReport';
import {
  ageingTotals,
  invoiceRows,
  issuedIn,
  monthlyTrend,
  salesBy,
  salesSummary,
  type Dimension,
  type InvoiceFilter,
} from '../utils/report';

import { filterInvoices, INVOICE_FILTERS, InvoicesTable, type InvoiceFilters } from './InvoicesTable';
import styles from './SalesReport.module.css';
import { SalesTrendChart } from './SalesTrendChart';
import { BUCKET_TONE, customerHref } from './status';

const DIMENSIONS: Dimension[] = ['product', 'species', 'customer'];

export function SalesReceivablesPage() {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const canSee = usePermission('invoices-payments', 'R');
  const { ledger, error, retry } = useSalesReport(canSee);

  const [periodParam, setPeriodParam] = useUrlParam('period');
  const [byParam, setByParam] = useUrlParam('by');
  const [q, setQ] = useUrlParam('q');
  const [statusParam, setStatus] = useUrlParam('status');
  const [species, setSpecies] = useUrlParam('species');
  const [ageParam, setAge] = useUrlParam('age');

  const period: Period = PERIODS.includes(periodParam as Period) ? (periodParam as Period) : 'QUARTER';
  const by: Dimension = DIMENSIONS.includes(byParam as Dimension) ? (byParam as Dimension) : 'product';
  const filters: InvoiceFilters = {
    q: q ?? '',
    status: INVOICE_FILTERS.includes(statusParam as InvoiceFilter) ? (statusParam as InvoiceFilter) : 'ALL',
    species: species ?? '',
    age: AGEING_BUCKETS.includes(ageParam as AgeingBucket) ? (ageParam as AgeingBucket) : '',
  };
  const { from, to } = periodRange(period, today);

  const rows = ledger ? invoiceRows(ledger, today) : [];
  const inPeriod = issuedIn(rows, from, to);
  const shown = filterInvoices(rows, filters);

  if (!canSee) {
    return (
      <PageBody>
        <PageHeader title={t('salesReport.title')} />
        <EmptyState icon="lock" title={t('salesReport.private.title')} text={t('salesReport.private.text')} />
      </PageBody>
    );
  }

  const lkr = (n: number) => formatLkr(n, locale);
  const compact = (n: number) => formatLkr(n, locale, { compact: true });
  const m3 = (n: number) => `${formatNumber(n, locale, 2)} m³`;
  const sum = ledger ? salesSummary(ledger, rows, from, to) : null;
  const groups = ledger ? salesBy(ledger, inPeriod, by) : [];
  const top = ledger ? salesBy(ledger, inPeriod, 'customer').slice(0, 5) : [];
  const ageing = ageingTotals(rows);
  const speciesOptions = [...new Set(rows.flatMap((r) => r.species))].sort();

  const changeFilters = (patch: Partial<InvoiceFilters>) => {
    if ('q' in patch) setQ(patch.q || null, { replace: true });
    if ('status' in patch) setStatus(patch.status === 'ALL' ? null : (patch.status ?? null), { replace: true });
    if ('species' in patch) setSpecies(patch.species || null, { replace: true });
    if ('age' in patch) setAge(patch.age || null, { replace: true });
  };
  const clearFilters = () => changeFilters({ q: '', status: 'ALL', species: '', age: '' });
  const showInvoices = (patch: Partial<InvoiceFilters>) => {
    changeFilters({ q: '', status: 'ALL', species: '', age: '', ...patch });
    document.getElementById('invoices-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  function exportCsv() {
    downloadCsv(
      'sales-receivables',
      [
        t('salesReport.col.invoice'),
        t('salesReport.col.order'),
        t('salesReport.col.customerCode'),
        t('salesReport.col.customer'),
        t('salesReport.col.species'),
        t('salesReport.col.quantity'),
        t('salesReport.col.issued'),
        t('salesReport.col.due'),
        t('salesReport.col.net'),
        t('salesReport.col.total'),
        t('salesReport.col.paid'),
        t('salesReport.col.creditedCol'),
        t('salesReport.col.balance'),
        t('salesReport.col.daysOverdue'),
        t('salesReport.col.status'),
      ],
      shown.map((r) => [
        r.number,
        r.orderRef ?? '',
        r.customerCode,
        r.customerName,
        r.species.join(', '),
        r.quantityM3,
        r.issueDate,
        r.dueDate,
        r.net,
        r.total,
        r.paid,
        r.credited,
        r.balance,
        r.daysOverdue,
        t(`salesReport.status.${r.status}`),
      ]),
    );
  }

  return (
    <div className={styles.printReport}>
      <PageBody>
        <PageHeader
          breadcrumb={[{ label: t('salesReport.breadcrumb'), href: '/reports' }, { label: t('salesReport.title') }]}
          title={t('salesReport.title')}
          description={t('salesReport.description')}
          actions={
            ledger ? (
              <>
                <Button variant="secondary" leftIcon={<Icon name="download" />} onClick={exportCsv}>
                  {t('salesReport.csv')}
                </Button>
                <Button variant="secondary" leftIcon={<Icon name="file" />} onClick={() => window.print()}>
                  {t('ui.print')}
                </Button>
              </>
            ) : undefined
          }
        />

        <div className={styles.toolbar}>
          <PeriodSelect value={period} onChange={(p) => setPeriodParam(p === 'QUARTER' ? null : p)} today={today} />
          <p className={styles.muted}>{t('salesReport.basis', { today: formatDate(today, locale) })}</p>
        </div>

        {!ledger && !error && <p className={styles.muted}>{t('common.loading')}</p>}
        {error && (
          <Callout tone="crit">
            {t('common.loadError')}{' '}
            <Button variant="secondary" size="sm" onClick={retry}>
              {t('salesReport.retry')}
            </Button>
          </Callout>
        )}

        {ledger && sum && (
          <>
            <StatTiles
              label={t('ui.summary')}
              tiles={[
                {
                  id: 'sales',
                  label: t('salesReport.kpi.sales'),
                  value: compact(sum.sales),
                  icon: 'trendUp',
                  hint: t('salesReport.kpi.salesHint', { count: sum.invoices, m3: m3(sum.quantityM3) }),
                },
                {
                  id: 'collected',
                  label: t('salesReport.kpi.collected'),
                  value: compact(sum.collected),
                  icon: 'wallet',
                  hint: t('salesReport.kpi.collectedHint'),
                },
                {
                  id: 'outstanding',
                  label: t('salesReport.kpi.outstanding'),
                  value: compact(sum.outstanding),
                  icon: 'file',
                  hint: t('salesReport.kpi.outstandingHint', { count: sum.openInvoices }),
                  onClick: () => showInvoices({ status: 'OPEN' }),
                  active: filters.status === 'OPEN',
                },
                {
                  id: 'overdue',
                  label: t('salesReport.kpi.overdue'),
                  value: compact(sum.overdue),
                  icon: 'warning',
                  tone: sum.overdue > 0 ? 'crit' : 'ok',
                  hint: t('salesReport.kpi.overdueHint', { count: sum.overdueInvoices }),
                  onClick: () => showInvoices({ status: 'OVERDUE' }),
                  active: filters.status === 'OVERDUE',
                },
              ]}
            />

            <div className={styles.split}>
              <Card title={t('salesReport.trend.title')} icon="chart">
                {inPeriod.length === 0 ? (
                  <p className={styles.muted}>{t('salesReport.noSales')}</p>
                ) : (
                  <SalesTrendChart points={monthlyTrend(rows, from, to)} />
                )}
              </Card>
              <Card title={t('salesReport.top.title')} icon="users" flush>
                <DataTable
                  caption={t('salesReport.top.title')}
                  pageSize={false}
                  minWidth={280}
                  mobile="scroll"
                  empty={<p className={styles.pad}>{t('salesReport.noSales')}</p>}
                >
                  <thead>
                    <tr>
                      <th scope="col">{t('salesReport.col.customer')}</th>
                      <th scope="col" className={tableStyles.num}>
                        {t('salesReport.col.sales')}
                      </th>
                      <th scope="col" className={tableStyles.num}>
                        {t('salesReport.col.share')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {top.map((c) => (
                      <tr key={c.key}>
                        <td>
                          <Link href={customerHref(c.key)} className={styles.link}>
                            {c.label}
                          </Link>
                        </td>
                        <td className={tableStyles.num}>{lkr(c.sales)}</td>
                        <td className={tableStyles.num}>{formatNumber(c.sharePct, locale, 1)} %</td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </Card>
            </div>

            <section className={styles.section} aria-labelledby="by-heading">
              <h2 id="by-heading" className={styles.h2}>
                {t('salesReport.by.title')}
              </h2>
              <Tabs
                label={t('salesReport.by.title')}
                value={by}
                onChange={(d) => setByParam(d === 'product' ? null : d, { replace: true })}
                tabs={DIMENSIONS.map((d) => ({ id: d, label: t(`salesReport.by.${d}`) }))}
              />
              <DataTable
                caption={t(`salesReport.by.${by}`)}
                minWidth={720}
                empty={<EmptyState icon="chart" title={t('salesReport.noSales')} text={t('salesReport.noSalesHint')} />}
              >
                <thead>
                  <tr>
                    <th scope="col">{t(`salesReport.col.${by}`)}</th>
                    <th scope="col" className={tableStyles.num}>
                      {t('salesReport.col.invoices')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('salesReport.col.quantity')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('salesReport.col.sales')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('salesReport.col.pricePerM3')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('salesReport.col.share')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <tr key={g.key}>
                      <td>
                        {by === 'customer' ? (
                          <Link href={customerHref(g.key)} className={styles.link}>
                            {g.label}
                          </Link>
                        ) : (
                          <span className={tableStyles.strong}>{g.label}</span>
                        )}
                        {g.detail && (
                          <span className={`${tableStyles.sub} ${by === 'customer' ? tableStyles.mono : ''}`}>
                            {g.detail}
                          </span>
                        )}
                      </td>
                      <td className={tableStyles.num}>{g.invoices}</td>
                      <td className={tableStyles.num}>{m3(g.quantityM3)}</td>
                      <td className={tableStyles.num}>{lkr(g.sales)}</td>
                      <td className={tableStyles.num}>{lkr(g.pricePerM3)}</td>
                      <td className={tableStyles.num}>{formatNumber(g.sharePct, locale, 1)} %</td>
                    </tr>
                  ))}
                </tbody>
                {groups.length > 1 && (
                  <tfoot>
                    <tr>
                      <td>{t('salesReport.total')}</td>
                      <td className={tableStyles.num}>{sum.invoices}</td>
                      <td className={tableStyles.num}>{m3(sum.quantityM3)}</td>
                      <td className={tableStyles.num}>{lkr(sum.sales)}</td>
                      <td className={tableStyles.num}>{lkr(sum.quantityM3 ? sum.sales / sum.quantityM3 : 0)}</td>
                      <td className={tableStyles.num}>100 %</td>
                    </tr>
                  </tfoot>
                )}
              </DataTable>
            </section>

            <section className={styles.section} aria-labelledby="ageing-heading">
              <h2 id="ageing-heading" className={styles.h2}>
                {t('salesReport.ageing.title')}
              </h2>
              <p className={styles.muted}>{t('salesReport.ageing.note', { amount: lkr(sum.outstanding) })}</p>
              <StatTiles
                label={t('salesReport.ageing.title')}
                tiles={ageing.map((a) => ({
                  id: a.bucket,
                  label: t(`salesReport.bucket.${a.bucket}`),
                  value: compact(a.amount),
                  icon: false,
                  tone: a.amount > 0 ? BUCKET_TONE[a.bucket] : undefined,
                  hint: t('salesReport.invoiceCount', { count: a.invoices }),
                  onClick: a.invoices ? () => showInvoices({ age: a.bucket }) : undefined,
                  active: filters.age === a.bucket,
                }))}
              />
            </section>

            <section className={styles.section} aria-labelledby="invoices-heading">
              <h2 id="invoices-heading" className={styles.h2}>
                {t('salesReport.invoices.title')}
              </h2>
              <InvoicesTable
                rows={shown}
                all={rows.length}
                filters={filters}
                onChange={changeFilters}
                onClear={clearFilters}
                speciesOptions={speciesOptions}
              />
            </section>
          </>
        )}
      </PageBody>
    </div>
  );
}
