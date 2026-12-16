'use client';

/**
 * FR-39 Create invoice (sequence diagram H "Generate invoice (with taxes)").
 * Start from a ready / dispatched order that has no invoice yet; the lines are filled in from the
 * order and VAT comes from master data (S-12.10). Save as draft to check it, or issue straight away.
 */
import { useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { companyToday } from '@/shared/lib/dates';
import { formatLkr } from '@/shared/lib/format';
import {
  invoiceTotals,
  roundLkr,
  type InvoiceLine,
  type LedgerInvoice,
  type SalesLedger,
} from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import {
  createInvoice,
  CURRENT_VAT_RATE,
  getVatRate,
  invoiceableOrders,
  invoicingErrorKey,
} from '../api/invoicing.api';

import styles from './Invoicing.module.css';

/** Lines for an order: the order value is VAT-inclusive, so the unit price is taken back out of VAT. */
function linesFromOrder(order: SalesLedger['orders'][number], vatRate: number): InvoiceLine[] {
  const net = order.amount / (1 + vatRate / 100);
  return [
    {
      description: order.summary,
      species: order.summary.split(' ')[0],
      grade: 'A',
      quantityM3: order.quantityM3,
      unitPrice: roundLkr(net / order.quantityM3),
    },
  ];
}

export function CreateInvoiceDialog({
  ledger,
  onClose,
  onSaved,
}: {
  ledger: SalesLedger;
  onClose: () => void;
  onSaved: (invoice: LedgerInvoice) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const orders = invoiceableOrders(ledger);
  const [orderRef, setOrderRef] = useState(orders[0]?.ref ?? '');
  const [issueDate, setIssueDate] = useState(companyToday());
  const [saving, setSaving] = useState<'draft' | 'issue' | null>(null);
  const [error, setError] = useState('');
  const [vatRate, setVatRate] = useState(CURRENT_VAT_RATE);

  useEffect(() => {
    let cancelled = false;
    getVatRate()
      .then((rate) => !cancelled && setVatRate(rate))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const order = orders.find((o) => o.ref === orderRef);
  const customer = ledger.customers.find((c) => c.code === order?.customerCode);
  const lines = order ? linesFromOrder(order, vatRate) : [];
  const totals = invoiceTotals({ lines, taxRate: vatRate });
  const lkr = (n: number) => formatLkr(n, locale);

  async function save(issue: boolean) {
    if (!order) return;
    setSaving(issue ? 'issue' : 'draft');
    setError('');
    try {
      const invoice = await createInvoice(
        { customerCode: order.customerCode, orderRef: order.ref, issueDate, lines },
        issue,
      );
      onSaved(invoice);
      onClose();
    } catch (err) {
      setError(t(invoicingErrorKey(err)));
      setSaving(null);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      size="lg"
      eyebrow={t('invoicing.title')}
      title={t('invoicing.create')}
      description={t('invoicing.createText')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={Boolean(saving)}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <>
          <Button
            variant="secondary"
            loading={saving === 'draft'}
            disabled={!order || Boolean(saving)}
            onClick={() => save(false)}
          >
            {t('common.saveDraft')}
          </Button>
          <Button loading={saving === 'issue'} disabled={!order || Boolean(saving)} onClick={() => save(true)}>
            {t('invoicing.issueNow')}
          </Button>
        </>
      }
    >
      {orders.length === 0 ? (
        <Callout tone="info">{t('invoicing.noOrders')}</Callout>
      ) : (
        <div className={styles.form}>
          <div className={styles.formRow}>
            <SelectField
              label={t('invoicing.field.order')}
              value={orderRef}
              onChange={(e) => setOrderRef(e.target.value)}
              options={orders.map((o) => ({
                value: o.ref,
                label: `${o.ref} · ${ledger.customers.find((c) => c.code === o.customerCode)?.name ?? o.customerCode} · ${t(`invoicing.orderStatus.${o.status}`)}`,
              }))}
              hint={t('invoicing.orderHint')}
              required
            />
            <TextField
              label={t('invoicing.field.date')}
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              required
            />
          </div>

          {order && customer && (
            <>
              <DetailList
                columns={2}
                items={[
                  { label: t('invoicing.field.customer'), value: customer.name },
                  {
                    label: t('invoicing.field.terms'),
                    value: t('invoicing.termsDays', { days: customer.paymentTermsDays }),
                  },
                ]}
              />
              {customer.onHold && <Callout tone="crit">{t('rules.br08.onHold')}</Callout>}
              <DataTable caption={t('invoicing.lines')} minWidth={480} pageSize={false}>
                <thead>
                  <tr>
                    <th scope="col">{t('invoicing.field.item')}</th>
                    <th scope="col" className={tableStyles.num}>
                      {t('invoicing.field.qty')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('invoicing.field.unitPrice')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('invoicing.field.amount')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.description}>
                      <td>{l.description}</td>
                      <td className={tableStyles.num}>{l.quantityM3} m³</td>
                      <td className={tableStyles.num}>{lkr(l.unitPrice)}</td>
                      <td className={tableStyles.num}>{lkr(roundLkr(l.quantityM3 * l.unitPrice))}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={3}>
                      {t('invoicing.subtotal')}
                    </th>
                    <td className={tableStyles.num}>{lkr(totals.subtotal)}</td>
                  </tr>
                  <tr>
                    <th scope="row" colSpan={3}>
                      {t('invoicing.vat', { rate: vatRate })}
                    </th>
                    <td className={tableStyles.num}>{lkr(totals.tax)}</td>
                  </tr>
                  <tr className={styles.totalRow}>
                    <th scope="row" colSpan={3}>
                      {t('invoicing.field.total')}
                    </th>
                    <td className={tableStyles.num}>{lkr(totals.total)}</td>
                  </tr>
                </tfoot>
              </DataTable>
              <p className={styles.muted}>{t('invoicing.vatHint')}</p>
            </>
          )}
          {error && <Callout tone="crit">{error}</Callout>}
        </div>
      )}
    </Dialog>
  );
}
