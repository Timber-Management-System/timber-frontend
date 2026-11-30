'use client';

/**
 * Popup to generate a compliance report (BR-03, BR-09).
 * Collects a date range and optional category scope, then builds a regulator-ready report.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { generateComplianceReport } from '../api/permit-documents.api';
import { validateReport, type FieldErrors } from '../schemas/permit-document.schema';
import type { PermitDocument, ReportInput } from '../types/permit-document.types';

import styles from './PermitDocumentsPage.module.css';
import { UPLOAD_CATEGORIES, categoryKey } from './status';

const FORM_ID = 'permit-doc-report-form';

function todayIso(): string {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

function monthStartIso(): string {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, 1].map((n) => String(n).padStart(2, '0')).join('-');
}

export function GenerateReportDialog({
  actor,
  onClose,
  onSaved,
}: {
  actor: string;
  onClose: () => void;
  onSaved: (doc: PermitDocument) => void;
}) {
  const t = useT();
  const today = todayIso();
  const [values, setValues] = useState<ReportInput>({
    periodFrom: monthStartIso(),
    periodTo: today,
    scope: 'ALL',
  });
  const [errors, setErrors] = useState<FieldErrors<ReportInput>>({});
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const set = (field: keyof ReportInput) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (errors[field]) setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validateReport(values, today);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    setFailed(false);
    try {
      const doc = await generateComplianceReport(values, { actor });
      onSaved(doc);
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      bodyTone="sections"
      eyebrow={t('permitDocs.eyebrow')}
      title={t('permitDocs.report.title')}
      description={t('permitDocs.report.description')}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={saving} leftIcon={<Icon name="clipboard" />}>
          {t('permitDocs.report.submit')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{t('common.saveError')}</Callout>}

        <FormSection number="01" title={t('permitDocs.report.section')}>
          <TextField
            label={t('permitDocs.report.from')}
            type="date"
            value={values.periodFrom}
            onChange={set('periodFrom')}
            error={errors.periodFrom && t(errors.periodFrom)}
            required
            autoFocus
          />
          <TextField
            label={t('permitDocs.report.to')}
            type="date"
            max={today}
            value={values.periodTo}
            onChange={set('periodTo')}
            error={errors.periodTo && t(errors.periodTo)}
            required
          />
          <FullWidth>
            <SelectField
              label={t('permitDocs.report.scope')}
              value={values.scope}
              onChange={set('scope')}
              options={[
                { value: 'ALL', label: t('permitDocs.tabs.ALL') },
                ...UPLOAD_CATEGORIES.map((c) => ({ value: c, label: t(categoryKey(c)) })),
              ]}
            />
          </FullWidth>
        </FormSection>

        <Callout tone="info">{t('permitDocs.report.hint')}</Callout>
      </form>
    </Dialog>
  );
}
