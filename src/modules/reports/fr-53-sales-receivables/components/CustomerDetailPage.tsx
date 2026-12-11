'use client';

/**
 * FR-53 · One customer's sales and account: what they bought, what they were invoiced, what they
 * paid. The printable statement and the credit limit are in credit control (FR-40, S-08.25).
 */
import Link from 'next/link';
import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { PeriodSelect } from '@/shared/components/ui/PeriodSelect';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatLkr, formatNumber } from '@/shared/lib/format';
import { PERIODS, periodRange, type Period } from '@/shared/lib/period';
import { customerPosition } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useSalesReport } from '../hooks/useSalesReport';
import { invoiceRows, salesSummary, type InvoiceFilter } from '../utils/report';

import { filterInvoices, INVOICE_FILTERS, InvoicesTable, type InvoiceFilters } from './InvoicesTable';
import styles from './SalesReport.module.css';
import { REPORT_HREF, statementHref } from './status';

const PAYMENT_TONE = { CLEARED: 'ok', PENDING_CLEARANCE: 'warn', BOUNCED: 'crit' } as const;

export function CustomerDetailPage({ customerId }: { customerId: string }) {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const canSee = usePermission('invoices-payments', 'R');
  const { ledger, error } = useSalesReport(canSee);
  const [periodParam, setPeriodParam] = useUrlParam('period');
  const [statusParam, setStatus] = useUrlParam('status');
  const [q, setQ] = useUrlParam('q');
  const period: Period = PERIODS.includes(periodParam as Period) ? (periodParam as Period) : 'YEAR';
  const { from, to } = periodRange(period, today);

  const code = decodeURIComponent(customerId).toUpperCase();
  const customer = ledger?.customers.find((c) => c.code.toUpperCase() === code);
  const rows = (ledger && customer ? invoiceRows(ledger, today).filter((r) => r.customerCode === customer.code) : []);

  if (!canSee) {
    return (
      <PageBody>
        <PageHeader title={t('salesReport.title')} />
        <EmptyState icon="lock" title={t('salesReport.private.title')} text={t('salesReport.private.text')} />
      </PageBody>
    );
  }
  if (error) {
    return (
      <PageBody>
        <Callout tone="crit">{t('common.loadError')}</Callout>
      </PageBody>
    );
  }
  if (!ledger) {
    return (
      <PageBody>
        <p className={styles.muted}>{t('common.loading')}</p>
      </PageBody>
    );
  }
  if (!customer) {
    return (
      <PageBody>
        <EmptyState
          icon="users"
          title={t('salesReport.customer.notFound')}
          text={t('salesReport.customer.notFoundHint', { code })}
          action={
            <Link href={REPORT_HREF} className={buttonClassName({ variant: 'secondary' })}>
              {t('salesReport.customer.back')}
            </Link>
          }
        />
      </PageBody>
    );
  }

  const lkr = (n: number) => formatLkr(n, locale);
  const m3 = (n: number) => `${formatNumber(n, locale, 2)} m³`;
  const own = { ...ledger, payments: ledger.payments.filter((p) => p.customerCode === customer.code) };
  const sum = salesSummary(own, rows, from, to);
  const position = customerPosition(customer, ledger, today);
  const available = Math.max(0, customer.creditLimit - position.outstanding - position.uninvoiced);
  const orders = ledger.orders
    .filter((o) => o.customerCode === customer.code)
    .sort((a, b) => b.date.localeCompare(a.date));
  const payments = [...own.payments].sort((a, b) => b.date.localeCompare(a.date));
  const numberOf = (id: string) => ledger.invoices.find((i) => i.id === id)?.number ?? id;

  const filters: InvoiceFilters = {
    q: q ?? '',
    status: INVOICE_FILTERS.includes(statusParam as InvoiceFilter) ? (statusParam as InvoiceFilter) : 'ALL',
    species: '',
    age: '',
  };
  const shown = filterInvoices(rows, filters);

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[
          { label: t('salesReport.breadcrumb'), href: '/reports' },
          { label: t('salesReport.title'), href: REPORT_HREF },
          { label: customer.name },
        ]}
        title={customer.name}
        description={t('salesReport.customer.meta', {
          code: customer.code,
          contact: customer.contactName,
          days: customer.paymentTermsDays,
        })}
        actions={
          <>
            <Link href={REPORT_HREF} className={buttonClassName({ variant: 'ghost' })}>
              {t('salesReport.customer.back')}
            </Link>
            <Link href={statementHref(customer.code)} className={buttonClassName({ variant: 'secondary' })}>
              <Icon name="file" />
              {t('salesReport.customer.statement')}
            </Link>
          </>
        }
      />

      {customer.onHold && (
        <Callout tone="crit">
          {t('salesReport.customer.onHold', { reason: customer.holdReason ?? '' })}
        </Callout>
      )}

      <div className={styles.toolbar}>
        <PeriodSelect value={period} onChange={(p) => setPeriodParam(p === 'YEAR' ? null : p)} today={today} />
      </div>

      <StatTiles
        label={t('ui.summary')}
        tiles={[
          {
            id: 'sales',
            label: t('salesReport.kpi.sales'),
            value: lkr(sum.sales),
            icon: 'trendUp',
            hint: t('salesReport.kpi.salesHint', { count: sum.invoices, m3: m3(sum.quantityM3) }),
          },
          {
            id: 'collected',
            label: t('salesReport.kpi.collected'),
            value: lkr(sum.collected),
            icon: 'wallet',
            hint: t('salesReport.kpi.collectedHint'),
          },
          {
            id: 'outstanding',
            label: t('salesReport.kpi.outstanding'),
            value: lkr(sum.outstanding),
            icon: 'file',
            tone: sum.overdue > 0 ? 'crit' : undefined,
            hint: t('salesReport.customer.overdueHint', { amount: lkr(sum.overdue) }),
          },
          {
            id: 'credit',
            label: t('salesReport.customer.available'),
            value: lkr(available),
            icon: 'shield',
            tone: available <= 0 ? 'crit' : undefined,
            hint: t('salesReport.customer.limitHint', { limit: lkr(customer.creditLimit) }),
          },
        ]}
      />

      <section className={styles.section} aria-labelledby="cust-invoices">
        <h2 id="cust-invoices" className={styles.h2}>
          {t('salesReport.invoices.title')}
        </h2>
        <InvoicesTable
          rows={shown}
          all={rows.length}
          filters={filters}
          onChange={(p) => {
            if ('q' in p) setQ(p.q || null, { replace: true });
            if ('status' in p) setStatus(p.status === 'ALL' ? null : (p.status ?? null), { replace: true });
          }}
          onClear={() => {
            setQ(null, { replace: true });
            setStatus(null, { replace: true });
          }}
          speciesOptions={[]}
          hideCustomer
        />
      </section>

      <section className={styles.section} aria-labelledby="cust-orders">
        <h2 id="cust-orders" className={styles.h2}>
          {t('salesReport.customer.orders')}
        </h2>
        <DataTable
          caption={t('salesReport.customer.orders')}
          minWidth={720}
          empty={<EmptyState icon="cart" title={t('salesReport.customer.noOrders')} />}
        >
          <thead>
            <tr>
              <th scope="col">{t('salesReport.col.order')}</th>
              <th scope="col">{t('salesReport.col.date')}</th>
              <th scope="col">{t('salesReport.col.product')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('salesReport.col.quantity')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('salesReport.col.total')}
              </th>
              <th scope="col">{t('salesReport.col.invoice')}</th>
              <th scope="col">{t('salesReport.col.status')}</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.ref}>
                <td className={`${tableStyles.mono} ${tableStyles.strong}`}>{o.ref}</td>
                <td>{formatDate(o.date, locale)}</td>
                <td>{o.summary}</td>
                <td className={tableStyles.num}>{m3(o.quantityM3)}</td>
                <td className={tableStyles.num}>{lkr(o.amount)}</td>
                <td className={tableStyles.mono}>{o.invoiceId ? numberOf(o.invoiceId) : '-'}</td>
                <td>
                  <Badge tone={o.status === 'CANCELLED' ? 'neutral' : o.status === 'DELIVERED' ? 'ok' : 'warn'}>
                    {t(`salesReport.order.${o.status}`)}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </section>

      <section className={styles.section} aria-labelledby="cust-payments">
        <h2 id="cust-payments" className={styles.h2}>
          {t('salesReport.customer.payments')}
        </h2>
        <DataTable
          caption={t('salesReport.customer.payments')}
          minWidth={760}
          empty={<EmptyState icon="wallet" title={t('salesReport.customer.noPayments')} />}
        >
          <thead>
            <tr>
              <th scope="col">{t('salesReport.col.receipt')}</th>
              <th scope="col">{t('salesReport.col.date')}</th>
              <th scope="col">{t('salesReport.col.method')}</th>
              <th scope="col">{t('salesReport.col.forInvoices')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('salesReport.col.amount')}
              </th>
              <th scope="col">{t('salesReport.col.status')}</th>
              <th scope="col">{t('salesReport.col.recordedBy')}</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td>
                  <span className={`${tableStyles.mono} ${tableStyles.strong}`}>{p.receiptNo}</span>
                  {p.reference && <span className={`${tableStyles.sub} ${tableStyles.mono}`}>{p.reference}</span>}
                </td>
                <td>{formatDate(p.date, locale)}</td>
                <td>{t(`salesReport.method.${p.method}`)}</td>
                <td className={tableStyles.mono}>{p.allocations.map((a) => numberOf(a.invoiceId)).join(', ')}</td>
                <td className={tableStyles.num}>{lkr(p.amount)}</td>
                <td>
                  <Badge tone={PAYMENT_TONE[p.status]}>{t(`salesReport.payment.${p.status}`)}</Badge>
                </td>
                <td>{p.recordedBy}</td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      </section>
    </PageBody>
  );
}
