'use client';

/** Add a tax rate (S-12.10). It waits for another person to approve it (BR-07). */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { companyToday } from '@/shared/lib/dates';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { createTaxRate, taxFailure } from '../api/tax-rates.api';
import { TAX_APPLIES_TO, TAX_TYPES, type TaxFailure, type TaxRate } from '../types/tax-rates.types';

const FORM_ID = 'master-tax-form';

export function TaxRateDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (code: string) => void }) {
  const t = useT();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [taxType, setTaxType] = useState<TaxRate['taxType']>('VAT');
  const [rate, setRate] = useState('');
  const [appliesTo, setAppliesTo] = useState<TaxRate['appliesTo']>('LOCAL_SALES');
  const [from, setFrom] = useState(companyToday());
  const [errors, setErrors] = useState<Partial<Record<'code' | 'name' | 'rate' | 'from', string>>>({});
  const [failure, setFailure] = useState<TaxFailure | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found: typeof errors = {};
    if (!code.trim()) found.code = t('validation.required');
    if (!name.trim()) found.name = t('validation.required');
    const value = Number(rate);
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(rate.trim()) || value > 100) found.rate = t('masterData.tax.rateError');
    if (!from) found.from = t('validation.required');
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setFailure(null);
    try {
      await createTaxRate({
        code: code.trim(),
        name: name.trim(),
        taxType,
        ratePct: value,
        appliesTo,
        effectiveFrom: from,
      });
      onSaved(code.trim());
      onClose();
    } catch (err) {
      const reason = taxFailure(err);
      if (reason === 'DUPLICATE_CODE') setErrors({ code: t(`masterData.tax.errors.${reason}`) });
      else if (reason === 'TAX_RATE_DATE') setErrors({ from: t(`masterData.tax.errors.${reason}`) });
      else setFailure(reason);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={t('masterData.title')}
      title={t('masterData.tax.add')}
      description={t('masterData.tax.addDescription')}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          {t('masterData.tax.submit')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate style={{ display: 'grid', gap: 14 }}>
        {failure && <Callout tone="crit">{t(`masterData.tax.errors.${failure}`)}</Callout>}
        <SelectField
          label={t('masterData.tax.taxType')}
          value={taxType}
          onChange={(e) => setTaxType(e.target.value as TaxRate['taxType'])}
          options={TAX_TYPES.map((v) => ({ value: v, label: t(`masterData.tax.type.${v}`) }))}
          required
        />
        <TextField
          label={t('masterData.tax.col.code')}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          error={errors.code}
          maxLength={20}
          required
          autoFocus
        />
        <TextField
          label={t('masterData.tax.name')}
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          maxLength={120}
          required
        />
        <TextField
          label={t('masterData.tax.ratePct')}
          type="number"
          min="0"
          max="100"
          step="0.01"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
          error={errors.rate}
          required
        />
        <SelectField
          label={t('masterData.tax.col.appliesTo')}
          value={appliesTo}
          onChange={(e) => setAppliesTo(e.target.value as TaxRate['appliesTo'])}
          options={TAX_APPLIES_TO.map((v) => ({ value: v, label: t(`masterData.tax.applies.${v}`) }))}
          required
        />
        <TextField
          label={t('masterData.tax.col.from')}
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          error={errors.from}
          required
        />
      </form>
    </Dialog>
  );
}
