'use client';

/**
 * FR-40 Change credit limit. Accountant / finance approver only (invoices-payments "A").
 * The old and new limit and the reason go into the credit activity log (BR-09).
 */
import { useState, type FormEvent } from 'react';

import { checkAdjustmentReason } from '@/business-rules/br-09-no-delete-adjust-only';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { formatLkr } from '@/shared/lib/format';
import type { LedgerCustomer } from '@/shared/types/sales-ledger';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { changeCreditLimit, creditErrorKey, type Actor } from '../api/credit-control.api';

import styles from './CreditControl.module.css';

export function CreditLimitDialog({
  customer,
  exposure,
  actor,
  onClose,
  onSaved,
}: {
  customer: LedgerCustomer;
  /** Current exposure (outstanding + not invoiced), to warn when the new limit is below it. */
  exposure: number;
  actor: Actor;
  onClose: () => void;
  onSaved: (limit: number) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const lkr = (n: number) => formatLkr(n, locale);
  const [limitText, setLimitText] = useState(String(customer.creditLimit));
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ limit?: string; reason?: string }>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const limit = Number(limitText);
  const validLimit = limitText.trim() !== '' && Number.isFinite(limit) && limit >= 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!validLimit) found.limit = t('validation.positiveNumber');
    const reasonCheck = checkAdjustmentReason(reason);
    if (!reasonCheck.ok) found.reason = t(reasonCheck.messageKey, reasonCheck.params);
    setErrors(found);
    if (found.limit || found.reason) return;
    setSaving(true);
    setSaveError('');
    try {
      await changeCreditLimit(customer.code, limit, reason, actor);
      onSaved(limit);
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
      eyebrow={customer.name}
      title={t('creditControl.limit.title')}
      description={t('creditControl.limit.text', { current: lkr(customer.creditLimit), exposure: lkr(exposure) })}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="credit-limit-form" loading={saving}>
          {t('creditControl.limit.save')}
        </Button>
      }
    >
      <form id="credit-limit-form" className={styles.form} onSubmit={submit} noValidate>
        <TextField
          label={t('creditControl.limit.newLimit')}
          inputMode="decimal"
          value={limitText}
          onChange={(e) => setLimitText(e.target.value)}
          hint={t('creditControl.limit.hint')}
          error={errors.limit}
          required
        />
        {validLimit && limit < exposure && <Callout tone="warn">{t('creditControl.limit.belowExposure')}</Callout>}
        <TextAreaField
          label={t('common.reason')}
          hint={t('creditControl.reasonHint')}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={errors.reason}
          required
        />
        {saveError && <Callout tone="crit">{saveError}</Callout>}
      </form>
    </Dialog>
  );
}
