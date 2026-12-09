'use client';

/**
 * FR-39 · S-08.7 Invoice and S-08.23 Payment receipt – printable documents (WR-07).
 * Separate pages so they can be linked, bookmarked and printed / saved as PDF.
 */
import Link from 'next/link';
import { useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Icon } from '@/shared/components/ui/Icon';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatLkr } from '@/shared/lib/format';
import {
  invoiceBalance,
  invoiceCredited,
  invoiceDisplayStatus,
  invoicePaid,
  invoiceTotals,
  roundLkr,
} from '@/shared/types/sales-ledger';
import { PrintButton, PrintSheet } from '@/web-requirements/wr-07-printing';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useInvoicing } from '../hooks/useInvoicing';

import styles from './Invoicing.module.css';
import { RecordPaymentDialog } from './RecordPaymentDialog';
import { INVOICE_TONE, PAYMENT_TONE, receiptHref } from './status';

const LIST = '/sales/invoicing-payments';

function DocHeader({ title, number }: { title: string; number: string }) {
  const t = useT();
  return (
    <header className={styles.docHeader}>
      <div>
        <p className={styles.docCompany}>{t('invoicing.doc.company')}</p>
        <p className={styles.muted}>{t('invoicing.doc.companyLine')}</p>
      </div>
      <div className={styles.docTitle}>
        <h2>{title}</h2>
        <p className={styles.mono}>{number}</p>
      </div>
    </header>
  );
}

export function InvoiceDocumentPage({ invoiceId }: { invoiceId: string }) {
  const t = useT();
  const locale = useLocale();
  const { data, error, reload } = useInvoicing();
  const canPayFinance = usePermission('invoices-payments', 'C');
  const canPaySales = usePermission('customers-sales', 'C');
  const canPay = canPayFinance || canPaySales;
  const [paying, setPaying] = useState(false);
  const [message, setMessage] = useState('');
  const lkr = (n: number) => formatLkr(n, locale);

  const invoice = data?.invoices.find((i) => i.id === invoiceId);
  const customer = data?.customers.find((c) => c.code === invoice?.customerCode);

  if (error || (data && !invoice)) {
    return (
      <PageBody narrow>
        <Callout tone="crit">{t('invoicing.notFound')}</Callout>
      </PageBody>
    );
  }
  if (!data || !invoice) return <PageBody>{t('common.loading')}</PageBody>;

  const totals = invoiceTotals(invoice);
  const paid = invoicePaid(invoice.id, data.payments);
  const credited = invoiceCredited(invoice.id, data.creditNotes);
  const balance = invoiceBalance(invoice, data);
  const status = invoiceDisplayStatus(invoice, data, companyToday());
  const payments = data.payments.filter((p) => p.allocations.some((a) => a.invoiceId === invoice.id));

  return (
    <PageBody narrow>
      <PageHeader
        breadcrumb={[{ label: t('invoicing.title'), href: LIST }, { label: invoice.number }]}
        title={t('invoicing.doc.invoiceTitle', { ref: invoice.number })}
        actions={
          <>
            <Link href={LIST} className={buttonClassName({ variant: 'ghost' })}>
              <Icon name="arrowLeft" /> {t('common.back')}
            </Link>
            <PrintButton label={t('ui.printOrPdf')} />
            {canPay && balance > 0 && (
              <Button leftIcon={<Icon name="wallet" />} onClick={() => setPaying(true)}>
                {t('invoicing.recordPayment')}
              </Button>
            )}
          </>
        }
      />
      <div aria-live="polite" className={styles.message}>
        {message && <Callout tone="ok">{message}</Callout>}
      </div>
      {invoice.status === 'VOID' && (
        <Callout tone="warn">{t('invoicing.voidedNote', { reason: invoice.voidReason ?? '' })}</Callout>
      )}

      <PrintSheet title={invoice.number}>
        <DocHeader title={t('invoicing.doc.taxInvoice')} number={invoice.number} />
        <div className={styles.docMeta}>
          <div>
            <p className={styles.docLabel}>{t('invoicing.doc.billTo')}</p>
            <p className={styles.docStrong}>{customer?.name}</p>
            <p className={styles.muted}>
              {customer?.contactName} · {customer?.phone}
            </p>
            <p className={styles.muted}>{customer?.contactEmail}</p>
          </div>
          <DetailList
            items={[
              { label: t('invoicing.field.date'), value: formatDate(invoice.issueDate, locale) },
              { label: t('invoicing.field.due'), value: formatDate(invoice.dueDate, locale) },
              { label: t('invoicing.field.order'), value: invoice.orderRef ?? '—' },
              { label: t('invoicing.field.dispatch'), value: invoice.dispatchRef ?? '—' },
              {
                label: t('invoicing.field.status'),
                value: <Badge tone={INVOICE_TONE[status]}>{t(`invoicing.status.${status}`)}</Badge>,
              },
            ]}
          />
        </div>

        <table className={styles.linesTable}>
          <caption className="sr-only">{t('invoicing.lines')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('invoicing.field.item')}</th>
              <th scope="col">{t('invoicing.field.grade')}</th>
              <th scope="col" className={styles.num}>
                {t('invoicing.field.qty')}
              </th>
              <th scope="col" className={styles.num}>
                {t('invoicing.field.unitPrice')}
              </th>
              <th scope="col" className={styles.num}>
                {t('invoicing.field.amount')}
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.lines.map((l, i) => (
              <tr key={i}>
                <td>{l.description}</td>
                <td>{l.grade}</td>
                <td className={styles.num}>{l.quantityM3} m³</td>
                <td className={styles.num}>{lkr(l.unitPrice)}</td>
                <td className={styles.num}>{lkr(roundLkr(l.quantityM3 * l.unitPrice))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={4}>
                {t('invoicing.subtotal')}
              </th>
              <td className={styles.num}>{lkr(totals.subtotal)}</td>
            </tr>
            <tr>
              <th scope="row" colSpan={4}>
                {t('invoicing.vat', { rate: invoice.taxRate })}
              </th>
              <td className={styles.num}>{lkr(totals.tax)}</td>
            </tr>
            <tr className={styles.totalRow}>
              <th scope="row" colSpan={4}>
                {t('invoicing.field.total')}
              </th>
              <td className={styles.num}>{lkr(totals.total)}</td>
            </tr>
            {paid > 0 && (
              <tr>
                <th scope="row" colSpan={4}>
                  {t('invoicing.field.paid')}
                </th>
                <td className={styles.num}>− {lkr(paid)}</td>
              </tr>
            )}
            {credited > 0 && (
              <tr>
                <th scope="row" colSpan={4}>
                  {t('invoicing.credited')}
                </th>
                <td className={styles.num}>− {lkr(credited)}</td>
              </tr>
            )}
            <tr className={styles.totalRow}>
              <th scope="row" colSpan={4}>
                {t('invoicing.balanceDue')}
              </th>
              <td className={styles.num}>{lkr(balance)}</td>
            </tr>
          </tfoot>
        </table>

        <p className={styles.docFoot}>{t('invoicing.doc.terms', { days: customer?.paymentTermsDays ?? 30 })}</p>
      </PrintSheet>

      {payments.length > 0 && (
        <section className={styles.related} aria-labelledby="inv-payments">
          <h2 id="inv-payments" className={styles.h3}>
            {t('invoicing.tabs.payments')}
          </h2>
          <ul className={styles.plainList}>
            {payments.map((p) => (
              <li key={p.id}>
                <Link href={receiptHref(p.id)} className={styles.mono}>
                  {p.receiptNo}
                </Link>{' '}
                · {formatDate(p.date, locale)} · {t(`invoicing.method.${p.method}`)} ·{' '}
                {lkr(p.allocations.find((a) => a.invoiceId === invoice.id)?.amount ?? 0)}{' '}
                <Badge tone={PAYMENT_TONE[p.status]}>{t(`invoicing.paymentStatus.${p.status}`)}</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      {paying && (
        <RecordPaymentDialog
          ledger={data}
          customerCode={invoice.customerCode}
          invoiceId={invoice.id}
          onClose={() => setPaying(false)}
          onSaved={(p) => {
            setMessage(t('invoicing.paymentSavedMsg', { ref: p.receiptNo, amount: lkr(p.amount) }));
            reload();
          }}
        />
      )}
    </PageBody>
  );
}

export function ReceiptDocumentPage({ paymentId }: { paymentId: string }) {
  const t = useT();
  const locale = useLocale();
  const { data, error } = useInvoicing();
  const lkr = (n: number) => formatLkr(n, locale);
  const payment = data?.payments.find((p) => p.id === paymentId);
  const customer = data?.customers.find((c) => c.code === payment?.customerCode);

  if (error || (data && !payment)) {
    return (
      <PageBody narrow>
        <Callout tone="crit">{t('invoicing.notFound')}</Callout>
      </PageBody>
    );
  }
  if (!data || !payment) return <PageBody>{t('common.loading')}</PageBody>;
  const allocated = roundLkr(payment.allocations.reduce((s, a) => s + a.amount, 0));

  return (
    <PageBody narrow>
      <PageHeader
        breadcrumb={[{ label: t('invoicing.title'), href: LIST }, { label: payment.receiptNo }]}
        title={t('invoicing.doc.receiptTitle', { ref: payment.receiptNo })}
        actions={
          <>
            <Link href={LIST} className={buttonClassName({ variant: 'ghost' })}>
              <Icon name="arrowLeft" /> {t('common.back')}
            </Link>
            <PrintButton label={t('ui.printOrPdf')} />
          </>
        }
      />
      {payment.status !== 'CLEARED' && (
        <Callout tone={payment.status === 'BOUNCED' ? 'crit' : 'warn'}>
          {t(`invoicing.receiptNote.${payment.status}`)}
        </Callout>
      )}
      <PrintSheet title={payment.receiptNo}>
        <DocHeader title={t('invoicing.doc.receipt')} number={payment.receiptNo} />
        <p className={styles.receiptLine}>
          {t('invoicing.doc.receivedFrom', {
            customer: customer?.name ?? payment.customerCode,
            amount: lkr(payment.amount),
          })}
        </p>
        <DetailList
          columns={2}
          items={[
            { label: t('invoicing.field.date'), value: formatDate(payment.date, locale) },
            { label: t('invoicing.field.method'), value: t(`invoicing.method.${payment.method}`) },
            { label: t('invoicing.field.reference'), value: payment.reference ?? '—' },
            { label: t('invoicing.field.status'), value: t(`invoicing.paymentStatus.${payment.status}`) },
          ]}
        />
        <table className={styles.linesTable}>
          <thead>
            <tr>
              <th scope="col">{t('invoicing.field.invoice')}</th>
              <th scope="col" className={styles.num}>
                {t('invoicing.field.amount')}
              </th>
            </tr>
          </thead>
          <tbody>
            {payment.allocations.map((a) => (
              <tr key={a.invoiceId}>
                <td className={styles.mono}>{data.invoices.find((i) => i.id === a.invoiceId)?.number}</td>
                <td className={styles.num}>{lkr(a.amount)}</td>
              </tr>
            ))}
            {payment.amount - allocated > 0 && (
              <tr>
                <td>{t('invoicing.onAccount')}</td>
                <td className={styles.num}>{lkr(roundLkr(payment.amount - allocated))}</td>
              </tr>
            )}
          </tbody>
        </table>
        <p className={styles.docFoot}>{t('invoicing.doc.recordedBy', { name: payment.recordedBy })}</p>
      </PrintSheet>
    </PageBody>
  );
}
