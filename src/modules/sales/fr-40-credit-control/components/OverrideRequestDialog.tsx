'use client';

/**
 * FR-40 · S-18.17 Credit override (dialog).
 * When an order would take a customer over their credit limit (BR-08), the Sales Officer asks a
 * manager / accountant to approve it (BR-07). The popup shows the numbers so the approver and the
 * requester see the same thing. Customers on hold can't be overridden: release the hold first.
 */
import { useState, type FormEvent } from 'react';

import { checkAdjustmentReason } from '@/business-rules/br-09-no-delete-adjust-only';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { companyToday } from '@/shared/lib/dates';
import { formatLkr, formatNumber } from '@/shared/lib/format';
import { customerPosition, type CreditOverrideRequest, type SalesLedger } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { creditErrorKey, requestOverride, type Actor } from '../api/credit-control.api';
import { orderCreditCheck, overrideCandidates } from '../utils/credit';

import styles from './CreditControl.module.css';

export function OverrideRequestDialog({
  ledger,
  actor,
  customerCode: initialCustomer,
  onClose,
  onSaved,
}: {
  ledger: SalesLedger;
  actor: Actor;
  customerCode?: string;
  onClose: () => void;
  onSaved: (request: CreditOverrideRequest) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const lkr = (n: number) => formatLkr(n, locale);
  /** BR-08 messages already say "LKR", so the numbers go in without the currency. */
  const amount = (value: string | number | undefined) => formatNumber(Number(value ?? 0), locale);

  const [customerCode, setCustomerCode] = useState(initialCustomer ?? '');
  const orders = customerCode ? overrideCandidates(ledger, customerCode) : [];
  const [orderRef, setOrderRef] = useState(orders[0]?.ref ?? '');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const customer = ledger.customers.find((c) => c.code === customerCode);
  const order = orders.find((o) => o.ref === orderRef);
  const position = customer ? customerPosition(customer, ledger, today) : null;
  const check = order ? orderCreditCheck(ledger, order, today) : null;
  const needed = check !== null && !check.ok && check.code === 'CREDIT_LIMIT_EXCEEDED';

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!order || !needed) return;
    const reasonCheck = checkAdjustmentReason(reason);
    if (!reasonCheck.ok) {
      setReasonError(t(reasonCheck.messageKey, reasonCheck.params));
      return;
    }
    setReasonError('');
    setSaving(true);
    setSaveError('');
    try {
      const request = await requestOverride({ customerCode, orderRef: order.ref, reason }, actor);
      onSaved(request);
      onClose();
    } catch (err) {
      setSaveError(t(creditErrorKey(err)));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      size="lg"
      eyebrow={t('creditControl.title')}
      title={t('creditControl.override.title')}
      description={t('creditControl.override.text')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="override-form" loading={saving} disabled={!needed}>
          {t('creditControl.override.send')}
        </Button>
      }
    >
      <form id="override-form" className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.formRow}>
          <SelectField
            label={t('creditControl.field.customer')}
            value={customerCode}
            placeholder={t('common.select')}
            onChange={(e) => {
              setCustomerCode(e.target.value);
              setOrderRef(overrideCandidates(ledger, e.target.value)[0]?.ref ?? '');
            }}
            options={ledger.customers.map((c) => ({ value: c.code, label: c.name }))}
            required
          />
          <SelectField
            label={t('creditControl.field.order')}
            value={orderRef}
            placeholder={orders.length ? t('common.select') : t('creditControl.override.noOrders')}
            onChange={(e) => setOrderRef(e.target.value)}
            options={orders.map((o) => ({ value: o.ref, label: `${o.ref} · ${o.summary} · ${lkr(o.amount)}` }))}
            disabled={!orders.length}
            required
          />
        </div>

        {customer && position && order && (
          <DetailList
            columns={2}
            items={[
              { label: t('creditControl.field.limit'), value: lkr(customer.creditLimit) },
              {
                label: t('creditControl.override.current'),
                value: lkr(position.outstanding + position.uninvoiced - order.amount),
              },
              { label: t('creditControl.override.thisOrder'), value: lkr(order.amount) },
              {
                label: t('creditControl.override.after'),
                value: lkr(position.outstanding + position.uninvoiced),
              },
              { label: t('creditControl.field.overdue'), value: lkr(position.overdue) },
              {
                label: t('creditControl.field.oldest'),
                value: position.oldestOverdueDays
                  ? t('creditControl.daysOverdue', { days: position.oldestOverdueDays })
                  : '-',
              },
            ]}
          />
        )}

        {check && !check.ok && (
          <Callout tone={check.code === 'CUSTOMER_ON_HOLD' ? 'crit' : 'warn'}>
            {t(check.messageKey, {
              limit: amount(check.params?.limit),
              exposure: amount(check.params?.exposure),
              over: amount(check.params?.over),
            })}
          </Callout>
        )}
        {check?.ok && <Callout tone="ok">{t('creditControl.override.notNeeded')}</Callout>}

        {needed && (
          <TextAreaField
            label={t('creditControl.override.reason')}
            hint={t('creditControl.override.reasonHint')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={reasonError}
            required
          />
        )}
        {saveError && <Callout tone="crit">{saveError}</Callout>}
      </form>
    </Dialog>
  );
}
