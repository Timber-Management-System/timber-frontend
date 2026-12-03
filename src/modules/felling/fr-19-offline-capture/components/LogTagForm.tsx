'use client';

import { useState, type FormEvent } from 'react';

import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { fieldCaptureActions } from '../hooks/useFieldCapture';
import { validateLogTag } from '../schemas/capture.schema';
import type { LogTagFormValues, ReferenceData } from '../types/offline-capture.types';
import { makeEntry } from '../utils/entry';

import styles from './FieldCapture.module.css';
import { focusFirstError, FormActions, SiteSelect, useErrorText } from './FormParts';

const EMPTY: LogTagFormValues = { siteId: '', logId: '', tagCode: '', treeId: '' };

type Errors = ReturnType<typeof validateLogTag>;

/** Log tag (offline): links the code on a physical tag / QR label to a log and its tree (BR-03). */
export function LogTagForm({
  reference,
  onSaved,
  onError,
}: {
  reference: ReferenceData;
  onSaved: (ref: string) => void;
  onError: (code: string) => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const { user } = useSession();
  const [values, setValues] = useState<LogTagFormValues>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const site = reference.sites.find((s) => s.id === values.siteId);

  const update = (field: keyof LogTagFormValues) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field])
      setErrors((e) => {
        const next = { ...e };
        delete next[field];
        return next;
      });
  };

  async function save(addNext: boolean) {
    const found = validateLogTag(values);
    setErrors(found);
    if (Object.keys(found).length || !site) {
      focusFirstError(Object.keys(found));
      return;
    }
    setSaving(true);
    try {
      const recordId = values.logId.trim().toUpperCase();
      const entry = makeEntry(
        {
          kind: 'LOG_TAG',
          recordId,
          siteId: site.id,
          siteLabel: site.label,
          permitRef: site.permitRef,
          savedBy: user?.fullName ?? '',
          data: { tagCode: values.tagCode.trim().toUpperCase(), treeId: values.treeId.trim().toUpperCase() },
        },
        null,
      );
      await fieldCaptureActions.saveEntry(entry, null);
      onSaved(recordId);
      setValues(
        addNext ? { ...EMPTY, siteId: values.siteId, treeId: values.treeId } : { ...EMPTY, siteId: values.siteId },
      );
      document.getElementById('fr19-logId')?.focus();
    } catch (error) {
      onError(error instanceof Error && error.message.startsWith('STORAGE_') ? error.message : 'STORAGE_FAILED');
    } finally {
      setSaving(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save(false);
  }

  function clear() {
    setValues(EMPTY);
    setErrors({});
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <div className={styles.formGrid}>
        <SiteSelect
          sites={reference.sites}
          value={values.siteId}
          onChange={update('siteId')}
          error={errorText(errors.siteId)}
        />
        <TextField
          id="fr19-logId"
          label={t('offlineCapture.field.logId')}
          placeholder={t('offlineCapture.field.example', { value: 'LG-0236' })}
          hint={t('offlineCapture.field.logIdHint')}
          autoCapitalize="characters"
          value={values.logId}
          onChange={(e) => update('logId')(e.target.value)}
          error={errorText(errors.logId)}
          required
        />
        <TextField
          id="fr19-tagCode"
          label={t('offlineCapture.field.tagCode')}
          placeholder={t('offlineCapture.field.example', { value: 'QR-000236' })}
          autoCapitalize="characters"
          value={values.tagCode}
          onChange={(e) => update('tagCode')(e.target.value)}
          error={errorText(errors.tagCode)}
          required
        />
        <TextField
          id="fr19-treeId"
          label={t('offlineCapture.field.treeId')}
          placeholder={t('offlineCapture.field.example', { value: 'TRE-0412' })}
          hint={t('offlineCapture.field.treeIdHint')}
          autoCapitalize="characters"
          value={values.treeId}
          onChange={(e) => update('treeId')(e.target.value)}
          error={errorText(errors.treeId)}
          required
        />
      </div>

      <FormActions saving={saving} onSaveNext={() => void save(true)} onClear={clear} />
    </form>
  );
}
