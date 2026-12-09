'use client';

/** FR-05 · S-18.3 Amend permit quota. Never below the volume already felled; logged with a reason (BR-09). */
import { useState, type FormEvent } from 'react';

import { remainingQuota, roundM3 } from '@/business-rules/br-01-permit-quota';
import { ADJUSTMENT_REASON_MIN } from '@/business-rules/br-09-no-delete-adjust-only';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { companyToday } from '@/shared/lib/dates';
import { formatM3 } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { amendPermitQuota, permitErrorKey } from '../api/felling-permit.api';
import type { FellingPermit } from '../types/felling-permit.types';

import styles from './FellingPermit.module.css';

type Errors = Partial<Record<'newQuota' | 'effectiveFrom' | 'authorityRef' | 'reason', string>>;

export function AmendQuotaDialog({
  permit,
  onClose,
  onSaved,
}: {
  permit: FellingPermit;
  onClose: () => void;
  onSaved: (permit: FellingPermit) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [newQuota, setNewQuota] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(companyToday());
  const [authorityRef, setAuthorityRef] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const quota = Number(newQuota);
  const validQuota = newQuota.trim() !== '' && Number.isFinite(quota) && quota > 0;

  function validate(): Errors {
    const e: Errors = {};
    if (!validQuota) e.newQuota = 'validation.positiveNumber';
    else if (roundM3(quota) < permit.usedM3) e.newQuota = 'fellingPermit.errors.QUOTA_BELOW_USED';
    if (!effectiveFrom) e.effectiveFrom = 'validation.required';
    if (!authorityRef.trim()) e.authorityRef = 'validation.required';
    if (reason.trim().length < ADJUSTMENT_REASON_MIN) e.reason = 'fellingPermit.amend.reasonShort';
    return e;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    setSaveError('');
    try {
      const updated = await amendPermitQuota(permit.id, {
        newQuotaM3: roundM3(quota),
        effectiveFrom,
        authorityRef: authorityRef.trim(),
        reason: reason.trim(),
        documentName: documentName || undefined,
      });
      onSaved(updated);
      onClose();
    } catch (err) {
      setSaveError(t(permitErrorKey(err), { used: formatM3(permit.usedM3, locale) }));
    } finally {
      setSaving(false);
    }
  }

  const err = (key?: string) =>
    key ? t(key, { used: formatM3(permit.usedM3, locale), min: ADJUSTMENT_REASON_MIN }) : undefined;

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      eyebrow={t('fellingPermit.breadcrumb')}
      title={t('fellingPermit.amend.title', { ref: permit.permitNo })}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="amend-quota-form" loading={saving}>
          {t('fellingPermit.amend.save')}
        </Button>
      }
    >
      <form id="amend-quota-form" className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.summaryBox}>
          <DetailList
            items={[
              { label: t('fellingPermit.amend.current'), value: formatM3(permit.quotaM3, locale) },
              { label: t('fellingPermit.field.used'), value: formatM3(permit.usedM3, locale) },
              {
                label: t('fellingPermit.field.remaining'),
                value: formatM3(Math.max(0, remainingQuota(permit.quotaM3, permit.usedM3)), locale),
              },
            ]}
          />
        </div>
        <div className={styles.formRow}>
          <TextField
            label={t('fellingPermit.amend.newQuota')}
            inputMode="decimal"
            value={newQuota}
            onChange={(e) => setNewQuota(e.target.value)}
            error={err(errors.newQuota)}
            hint={
              validQuota
                ? t('fellingPermit.amend.change', { change: formatM3(roundM3(quota - permit.quotaM3), locale) })
                : undefined
            }
            required
          />
          <TextField
            label={t('fellingPermit.amend.effectiveFrom')}
            type="date"
            value={effectiveFrom}
            onChange={(e) => setEffectiveFrom(e.target.value)}
            error={err(errors.effectiveFrom)}
            required
          />
        </div>
        <TextField
          label={t('fellingPermit.amend.authorityRef')}
          placeholder="FD/2026/114"
          value={authorityRef}
          onChange={(e) => setAuthorityRef(e.target.value)}
          error={err(errors.authorityRef)}
          required
        />
        <TextField
          label={t('fellingPermit.amend.letter')}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          hint={t('fellingPermit.amend.letterHint')}
          onChange={(e) => setDocumentName(e.target.files?.[0]?.name ?? '')}
        />
        <TextAreaField
          label={t('common.reason')}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={err(errors.reason)}
          hint={t('fellingPermit.amend.reasonHint')}
          required
        />
        <Callout tone="warn">{t('fellingPermit.amend.rule')}</Callout>
        {saveError && <Callout tone="crit">{saveError}</Callout>}
      </form>
    </Dialog>
  );
}
