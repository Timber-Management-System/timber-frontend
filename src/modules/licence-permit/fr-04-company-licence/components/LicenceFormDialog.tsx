'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { addDays, companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { SaveResult } from '../hooks/useCompanyLicences';
import {
  MIN_REASON,
  validateLicence,
  validateRenewal,
  type LicenceValidationErrors,
} from '../schemas/licenceValidation';
import { LICENCE_TYPES, type CompanyLicence, type CompanyLicenceFormData } from '../types/companyLicence';

import styles from './CompanyLicence.module.css';

export type LicenceFormMode = 'new' | 'correct' | 'renew';

const EMPTY: CompanyLicenceFormData = {
  licenceNumber: '',
  licenceType: '',
  issuingAuthority: '',
  issueDate: '',
  expiryDate: '',
  remarks: '',
};

const AUTHORITIES = [
  'Forest Department',
  'Central Environmental Authority',
  'Local Authority',
  'Divisional Secretariat',
];

/**
 * Add a licence, correct one (BR-09: with a reason, old values kept) or record its renewal.
 */
export function LicenceFormDialog({
  mode,
  licence,
  existing,
  onClose,
  onSave,
}: {
  mode: LicenceFormMode;
  licence?: CompanyLicence;
  existing: { id: string; licenceNumber: string }[];
  onClose: () => void;
  onSave: (data: CompanyLicenceFormData, reason: string) => Promise<SaveResult>;
}) {
  const t = useT();
  const locale = useLocale();
  const [form, setForm] = useState<CompanyLicenceFormData>(() => {
    if (!licence) return EMPTY;
    const base = {
      licenceNumber: licence.licenceNumber,
      licenceType: licence.licenceType,
      issuingAuthority: licence.issuingAuthority,
      issueDate: licence.issueDate,
      expiryDate: licence.expiryDate,
      remarks: licence.remarks ?? '',
    };
    if (mode !== 'renew') return base;
    // A renewal usually starts the day after the old expiry and runs for a year.
    const start = licence.expiryDate < companyToday() ? companyToday() : addDays(licence.expiryDate, 1);
    return { ...base, issueDate: start, expiryDate: addDays(start, 364) };
  });
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<LicenceValidationErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (field: keyof CompanyLicenceFormData) => (value: string) => setForm((f) => ({ ...f, [field]: value }));
  const err = (field: keyof LicenceValidationErrors) =>
    errors[field] ? t(errors[field] as string, { min: MIN_REASON }) : undefined;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found =
      mode === 'renew' && licence
        ? validateRenewal({ issueDate: form.issueDate, expiryDate: form.expiryDate, reason }, licence.expiryDate)
        : validateLicence(form, existing, { currentId: licence?.id, reason, requireReason: mode === 'correct' });
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setFailure(null);
    const result = await onSave(form, reason.trim());
    setSaving(false);
    if (!result.ok) setFailure(result.errorKey);
  }

  const renewing = mode === 'renew';
  const formId = 'licence-form';

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={t('licences.title')}
      title={t(`licences.form.title.${mode}`, { number: licence?.licenceNumber ?? '' })}
      description={t(`licences.form.description.${mode}`)}
      size="md"
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={formId} loading={saving}>
          {t(`licences.form.submit.${mode}`)}
        </Button>
      }
    >
      <form id={formId} className={styles.form} onSubmit={submit} noValidate>
        {failure && <Callout tone="crit">{t(failure)}</Callout>}
        {renewing && licence && (
          <Callout tone="info">{t('licences.form.renewNow', { date: formatDate(licence.expiryDate, locale) })}</Callout>
        )}
        <div className={styles.grid2}>
          <TextField
            label={t('licences.field.number')}
            value={form.licenceNumber}
            onChange={(e) => set('licenceNumber')(e.target.value)}
            error={err('licenceNumber')}
            hint={t('licences.field.numberHint')}
            disabled={renewing}
            required
          />
          <SelectField
            label={t('licences.field.type')}
            value={form.licenceType}
            onChange={(e) => set('licenceType')(e.target.value)}
            options={LICENCE_TYPES.map((value) => ({ value, label: t(`licences.type.${value}`) }))}
            placeholder={t('common.select')}
            error={err('licenceType')}
            disabled={renewing}
            required
          />
        </div>
        <TextField
          label={t('licences.field.authority')}
          value={form.issuingAuthority}
          onChange={(e) => set('issuingAuthority')(e.target.value)}
          error={err('issuingAuthority')}
          list="licence-authorities"
          disabled={renewing}
          required
        />
        <datalist id="licence-authorities">
          {AUTHORITIES.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
        <div className={styles.grid2}>
          <TextField
            type="date"
            label={t(renewing ? 'licences.field.newIssue' : 'licences.field.issued')}
            value={form.issueDate}
            onChange={(e) => set('issueDate')(e.target.value)}
            error={err('issueDate')}
            required
          />
          <TextField
            type="date"
            label={t(renewing ? 'licences.field.newExpiry' : 'licences.field.expires')}
            value={form.expiryDate}
            onChange={(e) => set('expiryDate')(e.target.value)}
            error={err('expiryDate')}
            required
          />
        </div>
        {!renewing && (
          <TextAreaField
            label={t('licences.field.remarks')}
            value={form.remarks}
            onChange={(e) => set('remarks')(e.target.value)}
            error={err('remarks')}
            rows={2}
          />
        )}
        {mode !== 'new' && (
          <TextAreaField
            label={t(renewing ? 'licences.field.renewReason' : 'licences.field.reason')}
            hint={t('licences.field.reasonHint', { min: MIN_REASON })}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={err('reason')}
            rows={2}
            required
          />
        )}
      </form>
    </Dialog>
  );
}
