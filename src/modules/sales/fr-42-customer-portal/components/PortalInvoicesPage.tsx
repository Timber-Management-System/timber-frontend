'use client';

/**
 * FR-42 · S-24.5 Invoices & payments and S-24.6 Invoice view (printable, WR-07).
 * Customers see what they owe and what we received. Cheques show as "waiting to clear" so the
 * balance never surprises them.
 */
import Link from 'next/link';
import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Tabs } from '@/shared/components/ui/Tabs';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatLkr, formatM3 } from '@/shared/lib/format';
import { invoiceCredited, invoicePaid, invoiceTotals, type PaymentStatus } from '@/shared/types/sales-ledger';
import { PrintButton, PrintSheet } from '@/web-requirements/wr-07-printing';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { invoiceRows, portalSummary } from '../utils/portal';

import styles from './Portal.module.css';
import { PortalFrame } from './PortalFrame';
import { INVOICE_TONE, portalInvoiceHref } from './status';

const PAYMENT_TONE: Record<PaymentStatus, 'ok' | 'warn' | 'crit'> = {
  CLEARED: 'ok',
  PENDING_CLEARANCE: 'warn',
  BOUNCED: 'crit',
};

export function PortalInvoicesPage() {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const [tab, setTab] = useState<'invoices' | 'payments'>('invoices');
  const lkr = (n: number) => formatLkr(n, locale);

  return (
    <PortalFrame>
      {(account) => {
        const rows = invoiceRows(account, today).sort((a, b) => b.invoice.issueDate.localeCompare(a.invoice.issueDate));
        const summary = portalSummary(account, today);
        const payments = [...account.payments].sort((a, b) => b.date.localeCompare(a.date));
        const numberOf = (id: string) => account.invoices.find((i) => i.id === id)?.number ?? '—';
        return (
          <>
            <PageHeader title={t('portal.invoices.title')} description={t('portal.invoices.description')} />
            <StatTiles
              label={t('ui.summary')}
              tiles={[
                { id: 'balance', label: t('portal.home.balance'), value: lkr(summary.balance) },
                {
                  id: 'overdue',
                  label: t('portal.home.overdue'),
                  value: lkr(summary.overdue),
                  tone: summary.overdue > 0 ? 'crit' : 'ok',
                },
                {
                  id: 'paid',
                  label: t('portal.invoices.paidTotal'),
                  value: lkr(payments.filter((p) => p.status === 'CLEARED').reduce((s, p) => s + p.amount, 0)),
                  tone: 'ok',
                },
              ]}
            />
            <Callout tone="info">{t('portal.invoices.howToPay')}</Callout>
            <Tabs
              label={t('ui.tabs')}
              value={tab}
              onChange={setTab}
              tabs={[
                { id: 'invoices', label: t('portal.invoices.tabInvoices'), count: rows.length },
                { id: 'payments', label: t('portal.invoices.tabPayments'), count: payments.length },
              ]}
            />
            {tab === 'invoices' &&
              (rows.length === 0 ? (
                <EmptyState icon="wallet" title={t('portal.invoices.empty')} />
              ) : (
                <DataTable caption={t('portal.invoices.tabInvoices')} minWidth={760}>
                  <thead>
                    <tr>
                      <th scope="col">{t('portal.field.invoice')}</th>
                      <th scope="col">{t('portal.field.date')}</th>
                      <th scope="col">{t('portal.field.due')}</th>
                      <th scope="col" className={tableStyles.num}>
                        {t('portal.field.total')}
                      </th>
                      <th scope="col" className={tableStyles.num}>
                        {t('portal.field.balance')}
                      </th>
                      <th scope="col">{t('portal.field.status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.invoice.id} className={r.status === 'OVERDUE' ? tableStyles.rowCrit : undefined}>
                        <td>
                          <Link className={tableStyles.ref} href={portalInvoiceHref(r.invoice.id)}>
                            {r.invoice.number}
                          </Link>
                          <span className={tableStyles.sub}>{r.invoice.orderRef ?? ''}</span>
                        </td>
                        <td>{formatDate(r.invoice.issueDate, locale)}</td>
                        <td>{formatDate(r.invoice.dueDate, locale)}</td>
                        <td className={tableStyles.num}>{lkr(r.total)}</td>
                        <td className={`${tableStyles.num} ${tableStyles.strong}`}>{lkr(r.balance)}</td>
                        <td>
                          <Badge tone={INVOICE_TONE[r.status]}>{t(`portal.invoiceStatus.${r.status}`)}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              ))}
            {tab === 'payments' &&
              (payments.length === 0 ? (
                <EmptyState icon="wallet" title={t('portal.invoices.noPayments')} />
              ) : (
                <DataTable caption={t('portal.invoices.tabPayments')} minWidth={720}>
                  <thead>
                    <tr>
                      <th scope="col">{t('portal.field.receipt')}</th>
                      <th scope="col">{t('portal.field.date')}</th>
                      <th scope="col">{t('portal.field.method')}</th>
                      <th scope="col">{t('portal.field.forInvoices')}</th>
                      <th scope="col" className={tableStyles.num}>
                        {t('portal.field.amount')}
                      </th>
                      <th scope="col">{t('portal.field.status')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className={tableStyles.mono}>{p.receiptNo}</td>
                        <td>{formatDate(p.date, locale)}</td>
                        <td>
                          {t(`portal.method.${p.method}`)}
                          {p.reference && <span className={tableStyles.sub}>{p.reference}</span>}
                        </td>
                        <td className={tableStyles.mono}>
                          {p.allocations.map((a) => numberOf(a.invoiceId)).join(', ') || t('portal.invoices.onAccount')}
                        </td>
                        <td className={`${tableStyles.num} ${tableStyles.strong}`}>{lkr(p.amount)}</td>
                        <td>
                          <Badge tone={PAYMENT_TONE[p.status]}>{t(`portal.paymentStatus.${p.status}`)}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              ))}
          </>
        );
      }}
    </PortalFrame>
  );
}

export function PortalInvoicePage({ invoiceId }: { invoiceId: string }) {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const lkr = (n: number) => formatLkr(n, locale);

  return (
    <PortalFrame narrow>
      {(account) => {
        const row = invoiceRows(account, today).find((r) => r.invoice.id === invoiceId);
        if (!row) return <Callout tone="crit">{t('portal.notFound')}</Callout>;
        const { invoice } = row;
        const totals = invoiceTotals(invoice);
        const paid = invoicePaid(invoice.id, account.payments);
        const credited = invoiceCredited(invoice.id, account.creditNotes);
        return (
          <>
            <PageHeader
              breadcrumb={[{ label: t('portal.invoices.title'), href: '/portal/invoices' }, { label: invoice.number }]}
              title={t('portal.invoice.title', { ref: invoice.number })}
              actions={
                <>
                  <Link href="/portal/invoices" className={buttonClassName({ variant: 'ghost' })}>
                    <Icon name="arrowLeft" /> {t('common.back')}
                  </Link>
                  <PrintButton label={t('ui.printOrPdf')} />
                </>
              }
            />
            {invoice.status === 'VOID' && <Callout tone="warn">{t('portal.invoice.void')}</Callout>}
            <PrintSheet title={invoice.number}>
              <header className={styles.docHeader}>
                <div>
                  <p className={styles.docCompany}>{t('portal.doc.company')}</p>
                  <p className={styles.muted}>{t('portal.doc.companyLine')}</p>
                </div>
                <div className={styles.docTitle}>
                  <h2>{t('portal.doc.taxInvoice')}</h2>
                  <p className={styles.mono}>{invoice.number}</p>
                  <Badge tone={INVOICE_TONE[row.status]}>{t(`portal.invoiceStatus.${row.status}`)}</Badge>
                </div>
              </header>
              <div className={styles.docMeta}>
                <div>
                  <p className={styles.docLabel}>{t('portal.doc.billTo')}</p>
                  <p className={styles.docStrong}>{account.customer.name}</p>
                  <p className={styles.muted}>{account.customer.contactName}</p>
                </div>
                <div>
                  <p className={styles.docLabel}>{t('portal.field.date')}</p>
                  <p className={styles.docStrong}>{formatDate(invoice.issueDate, locale)}</p>
                  <p className={styles.muted}>
                    {t('portal.invoices.dueOn', { date: formatDate(invoice.dueDate, locale) })}
                    {invoice.orderRef && ` · ${invoice.orderRef}`}
                  </p>
                </div>
              </div>
              <div className={styles.lines}>
                <table className={styles.linesTable}>
                  <caption className="sr-only">{invoice.number}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t('portal.field.item')}</th>
                      <th scope="col" className={styles.num}>
                        {t('portal.field.quantity')}
                      </th>
                      <th scope="col" className={styles.num}>
                        {t('portal.field.unitPrice')}
                      </th>
                      <th scope="col" className={styles.num}>
                        {t('portal.field.amount')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.lines.map((l) => (
                      <tr key={l.description}>
                        <td>
                          {l.description}
                          <span className={styles.subText}>{t('portal.grade', { grade: l.grade })}</span>
                        </td>
                        <td className={styles.num}>{formatM3(l.quantityM3, locale)}</td>
                        <td className={styles.num}>{lkr(l.unitPrice)}</td>
                        <td className={styles.num}>{lkr(l.quantityM3 * l.unitPrice)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colSpan={3}>
                        {t('portal.invoice.subtotal')}
                      </th>
                      <td className={styles.num}>{lkr(totals.subtotal)}</td>
                    </tr>
                    <tr>
                      <th scope="row" colSpan={3}>
                        {t('portal.invoice.vat', { rate: invoice.taxRate })}
                      </th>
                      <td className={styles.num}>{lkr(totals.tax)}</td>
                    </tr>
                    <tr className={styles.totalRow}>
                      <th scope="row" colSpan={3}>
                        {t('portal.field.total')}
                      </th>
                      <td className={styles.num}>{lkr(totals.total)}</td>
                    </tr>
                    {paid > 0 && (
                      <tr>
                        <th scope="row" colSpan={3}>
                          {t('portal.invoice.paid')}
                        </th>
                        <td className={styles.num}>− {lkr(paid)}</td>
                      </tr>
                    )}
                    {credited > 0 && (
                      <tr>
                        <th scope="row" colSpan={3}>
                          {t('portal.invoice.credited')}
                        </th>
                        <td className={styles.num}>− {lkr(credited)}</td>
                      </tr>
                    )}
                    <tr className={styles.totalRow}>
                      <th scope="row" colSpan={3}>
                        {t('portal.field.balance')}
                      </th>
                      <td className={styles.num}>{lkr(row.balance)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className={styles.docFoot}>{t('portal.invoices.howToPay')}</p>
            </PrintSheet>
          </>
        );
      }}
    </PortalFrame>
  );
}
