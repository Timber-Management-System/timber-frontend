'use client';

/**
 * FR-41 · S-18.18 New complaint (dialog). For anything that is not goods coming back: quality,
 * late delivery, billing… If the customer is sending timber back, use New return (S-23.3) instead.
 */
import Link from 'next/link';
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import type { CaseCategory, CaseChannel, LedgerCase, SalesLedger } from '@/shared/types/sales-ledger';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { createCase, returnsErrorKey, type Actor } from '../api/returns.api';

import styles from './Returns.module.css';

export const CATEGORIES: CaseCategory[] = [
  'QUALITY',
  'WRONG_SIZE',
  'SHORT_DELIVERY',
  'DAMAGED',
  'LATE_DELIVERY',
  'BILLING',
  'OTHER',
];
export const CHANNELS: CaseChannel[] = ['PHONE', 'EMAIL', 'VISIT', 'PORTAL'];

export function NewComplaintDialog({
  ledger,
  actor,
  onClose,
  onSaved,
}: {
  ledger: SalesLedger;
  actor: Actor;
  onClose: () => void;
  onSaved: (c: LedgerCase) => void;
}) {
  const t = useT();
  const [customerCode, setCustomerCode] = useState('');
  const [invoiceId, setInvoiceId] = useState('');
  const [category, setCategory] = useState<CaseCategory>('QUALITY');
  const [channel, setChannel] = useState<CaseChannel>('PHONE');
  const [description, setDescription] = useState('');
  const [needsInspection, setNeedsInspection] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const invoices = ledger.invoices.filter((i) => i.customerCode === customerCode && i.status === 'ISSUED');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!customerCode) found.customer = t('validation.required');
    if (description.trim().length < 5) found.description = t('returns.errors.TEXT_REQUIRED');
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setSaveError('');
    try {
      const created = await createCase(
        {
          type: 'COMPLAINT',
          customerCode,
          invoiceId: invoiceId || undefined,
          category,
          channel,
          description,
          items: [],
          needsInspection,
        },
        actor,
      );
      onSaved(created);
      onClose();
    } catch (err) {
      setSaveError(t(returnsErrorKey(err)));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      size="lg"
      eyebrow={t('returns.title')}
      title={t('returns.newComplaint')}
      description={
        <>
          {t('returns.complaint.text')}{' '}
          <Link href="/sales/returns-complaints/new">{t('returns.complaint.returnInstead')}</Link>
        </>
      }
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="complaint-form" loading={saving}>
          {t('returns.complaint.save')}
        </Button>
      }
    >
      <form id="complaint-form" className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.formRow}>
          <SelectField
            label={t('returns.field.customer')}
            value={customerCode}
            placeholder={t('common.select')}
            onChange={(e) => {
              setCustomerCode(e.target.value);
              setInvoiceId('');
            }}
            options={ledger.customers.map((c) => ({ value: c.code, label: c.name }))}
            error={errors.customer}
            required
          />
          <SelectField
            label={t('returns.field.invoice')}
            value={invoiceId}
            placeholder={t('returns.complaint.noInvoice')}
            onChange={(e) => setInvoiceId(e.target.value)}
            options={invoices.map((i) => ({ value: i.id, label: `${i.number} · ${i.orderRef ?? ''}` }))}
            disabled={!customerCode}
            hint={t('returns.complaint.invoiceHint')}
          />
          <SelectField
            label={t('returns.field.category')}
            value={category}
            onChange={(e) => setCategory(e.target.value as CaseCategory)}
            options={CATEGORIES.map((c) => ({ value: c, label: t(`returns.category.${c}`) }))}
          />
          <SelectField
            label={t('returns.field.channel')}
            value={channel}
            onChange={(e) => setChannel(e.target.value as CaseChannel)}
            options={CHANNELS.map((c) => ({ value: c, label: t(`returns.channel.${c}`) }))}
          />
        </div>
        <TextAreaField
          label={t('returns.field.whatHappened')}
          hint={t('returns.complaint.descriptionHint')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={errors.description}
          rows={4}
          required
        />
        <Checkbox
          label={t('returns.complaint.needsInspection')}
          checked={needsInspection}
          onChange={(e) => setNeedsInspection(e.target.checked)}
        />
        {saveError && <Callout tone="crit">{saveError}</Callout>}
      </form>
    </Dialog>
  );
}
