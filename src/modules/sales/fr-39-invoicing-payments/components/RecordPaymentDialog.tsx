'use client';

/**
 * FR-39 · S-08.8 Record payment (sequence diagrams H and J).
 * Pick the customer, enter what was received; it is spread over their open invoices oldest first
 * (editable). Anything not allocated stays "on account". Cheques wait for clearance.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatLkr } from '@/shared/lib/format';
import { roundLkr, type LedgerPayment, type PaymentMethod, type SalesLedger } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { invoicingErrorKey, needsReference, recordPayment } from '../api/invoicing.api';
import { allocationProblems, suggestAllocations, unallocated, type AllocationRow } from '../utils/allocation';

import styles from './Invoicing.module.css';

const METHODS: PaymentMethod[] = ['BANK_TRANSFER', 'CHEQUE', 'CASH', 'CARD'];

export function RecordPaymentDialog({
  ledger,
  customerCode: initialCustomer,
  invoiceId,
  onClose,
  onSaved,
}: {
  ledger: SalesLedger;
  customerCode?: string;
  invoiceId?: string;
  onClose: () => void;
  onSaved: (payment: LedgerPayment) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const lkr = (n: number) => formatLkr(n, locale);

  const firstBalance = invoiceId
    ? (suggestAllocations(ledger, initialCustomer ?? '', Number.MAX_SAFE_INTEGER, invoiceId)[0]?.balance ?? 0)
    : 0;
  const [customerCode, setCustomerCode] = useState(initialCustomer ?? '');
  const [amountText, setAmountText] = useState(firstBalance ? String(firstBalance) : '');
  const [date, setDate] = useState(companyToday());
  const [method, setMethod] = useState<PaymentMethod>('BANK_TRANSFER');
  const [reference, setReference] = useState('');
  const [rows, setRows] = useState<AllocationRow[]>(() =>
    initialCustomer ? suggestAllocations(ledger, initialCustomer, firstBalance, invoiceId) : [],
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const amount = Number(amountText);
  const validAmount = amountText.trim() !== '' && Number.isFinite(amount) && amount > 0;
  const left = validAmount ? unallocated(rows, amount) : 0;
  const problems = validAmount ? allocationProblems(rows, amount) : [];

  function redistribute(code: string, value: number) {
    setRows(code ? suggestAllocations(ledger, code, value, invoiceId) : []);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!customerCode) found.customer = t('validation.required');
    if (!validAmount) found.amount = t('validation.positiveNumber');
    if (!date) found.date = t('validation.required');
    if (needsReference(method) && !reference.trim()) found.reference = t('invoicing.errors.REFERENCE_REQUIRED');
    setErrors(found);
    if (Object.keys(found).length || problems.length) return;
    setSaving(true);
    setSaveError('');
    try {
      const payment = await recordPayment({
        customerCode,
        date,
        amount: roundLkr(amount),
        method,
        reference: reference.trim() || undefined,
        allocations: rows
          .filter((r) => r.amount > 0)
          .map((r) => ({ invoiceId: r.invoice.id, amount: roundLkr(r.amount) })),
      });
      onSaved(payment);
      onClose();
    } catch (err) {
      setSaveError(t(invoicingErrorKey(err)));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      size="lg"
      eyebrow={t('invoicing.title')}
      title={t('invoicing.recordPayment')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="record-payment-form" loading={saving}>
          {t('invoicing.savePayment')}
        </Button>
      }
    >
      <form id="record-payment-form" className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.formRow}>
          <SelectField
            label={t('invoicing.field.customer')}
            value={customerCode}
            placeholder={t('common.select')}
            onChange={(e) => {
              setCustomerCode(e.target.value);
              redistribute(e.target.value, validAmount ? amount : 0);
            }}
            options={ledger.customers.map((c) => ({ value: c.code, label: c.name }))}
            error={errors.customer}
            required
          />
          <TextField
            label={t('invoicing.field.amountReceived')}
            inputMode="decimal"
            value={amountText}
            onChange={(e) => {
              setAmountText(e.target.value);
              const n = Number(e.target.value);
              redistribute(customerCode, Number.isFinite(n) && n > 0 ? n : 0);
            }}
            error={errors.amount}
            hint="LKR"
            required
          />
          <TextField
            label={t('invoicing.field.date')}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            error={errors.date}
            required
          />
          <SelectField
            label={t('invoicing.field.method')}
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            options={METHODS.map((m) => ({ value: m, label: t(`invoicing.method.${m}`) }))}
            hint={method === 'CHEQUE' ? t('invoicing.chequeHint') : undefined}
          />
          <TextField
            label={t('invoicing.field.reference')}
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder={method === 'CHEQUE' ? 'HNB 004512' : method === 'CASH' ? '' : 'BOC-TT-55812'}
            error={errors.reference}
            required={needsReference(method)}
          />
        </div>

        {customerCode && (
          <fieldset className={styles.allocation}>
            <legend>{t('invoicing.allocate')}</legend>
            {rows.length === 0 ? (
              <p className={styles.muted}>{t('invoicing.noOpenInvoices')}</p>
            ) : (
              <DataTable caption={t('invoicing.allocate')} minWidth={480} pageSize={false}>
                <thead>
                  <tr>
                    <th scope="col">{t('invoicing.field.invoice')}</th>
                    <th scope="col">{t('invoicing.field.due')}</th>
                    <th scope="col" className={tableStyles.num}>
                      {t('invoicing.field.balance')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('invoicing.field.allocate')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.invoice.id}>
                      <td className={tableStyles.mono}>{r.invoice.number}</td>
                      <td>{formatDate(r.invoice.dueDate, locale)}</td>
                      <td className={tableStyles.num}>{lkr(r.balance)}</td>
                      <td className={tableStyles.num}>
                        <input
                          className={styles.amountInput}
                          inputMode="decimal"
                          aria-label={t('invoicing.allocateTo', { ref: r.invoice.number })}
                          value={r.amount || ''}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            setRows(
                              rows.map((row, j) => (j === i ? { ...row, amount: Number.isFinite(n) ? n : 0 } : row)),
                            );
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            )}
            {validAmount && (
              <p className={left < 0 ? styles.fieldError : styles.muted} aria-live="polite">
                {left > 0
                  ? t('invoicing.leftOnAccount', { amount: lkr(left) })
                  : left === 0
                    ? t('invoicing.fullyAllocated')
                    : ''}
              </p>
            )}
          </fieldset>
        )}

        {problems.map((p) => (
          <Callout key={p} tone="crit">
            {t(p)}
          </Callout>
        ))}
        {saveError && <Callout tone="crit">{saveError}</Callout>}
      </form>
    </Dialog>
  );
}
