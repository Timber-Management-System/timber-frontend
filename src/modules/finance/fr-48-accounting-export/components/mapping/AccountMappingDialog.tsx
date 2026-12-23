'use client';

import { useId, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { TextField } from '@/shared/components/ui/TextField';
import { ApiError } from '@/shared/lib/api-client';
import { useT } from '@/web-requirements/wr-08-multi-language';

import {
  hasErrors,
  validateAccountMapping,
  type MappingField,
  type ValidationErrors,
} from '../../schemas/accounting-export.schema';
import type { AccountMapping, AccountMappingInput } from '../../types/accounting-export.types';
import styles from '../AccountingExportPage.module.css';

export interface AccountMappingDialogProps {
  open: boolean;
  mapping: AccountMapping | null;
  existingMappings: AccountMapping[];
  onClose: () => void;
  onSave: (input: AccountMappingInput, editingId?: string) => Promise<void>;
}

function initialValues(mapping: AccountMapping | null): AccountMappingInput {
  return {
    systemItem: mapping?.systemItem ?? '',
    accountCode: mapping?.accountCode ?? '',
    accountName: mapping?.accountName ?? '',
  };
}

export function AccountMappingDialog({ open, mapping, existingMappings, onClose, onSave }: AccountMappingDialogProps) {
  const t = useT();
  const formId = useId();
  const sessionKey = open ? (mapping?.id ?? 'new') : 'closed';

  const [lastKey, setLastKey] = useState(sessionKey);
  const [values, setValues] = useState<AccountMappingInput>(() => initialValues(mapping));
  const [errors, setErrors] = useState<ValidationErrors<MappingField>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  if (sessionKey !== lastKey) {
    setLastKey(sessionKey);
    if (open) {
      setValues(initialValues(mapping));
      setErrors({});
      setSubmitError(null);
      setConfirmDiscard(false);
    }
  }

  const baseline = initialValues(mapping);
  const isDirty =
    values.systemItem !== baseline.systemItem ||
    values.accountCode !== baseline.accountCode ||
    values.accountName !== baseline.accountName;

  function requestClose() {
    if (saving) return;
    if (isDirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    setConfirmDiscard(false);
    onClose();
  }

  function updateField<K extends keyof AccountMappingInput>(key: K, val: AccountMappingInput[K]) {
    setValues((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
    if (submitError) setSubmitError(null);
    if (confirmDiscard) setConfirmDiscard(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const validation = validateAccountMapping(values, existingMappings, mapping?.id);
    if (hasErrors(validation)) {
      setErrors(validation);
      return;
    }
    setSaving(true);
    setSubmitError(null);
    try {
      await onSave(values, mapping?.id);
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError && err.serverMessage ? err.serverMessage : t('accountingExport.details.actionError');
      setSubmitError(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={requestClose}
      size="md"
      bodyTone="sections"
      eyebrow={t('accountingExport.eyebrow')}
      title={mapping ? t('accountingExport.mapping.editTitle') : t('accountingExport.mapping.addTitle')}
      description={t('accountingExport.mapping.formDesc')}
      closeLabel={t('accountingExport.details.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="secondary" disabled={saving} onClick={requestClose}>
          {t('accountingExport.mapping.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={formId} loading={saving}>
          {t('accountingExport.mapping.save')}
        </Button>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className={styles.dialogStack}>
        {confirmDiscard && (
          <div className={styles.discardBar} role="alert">
            <span>{t('accountingExport.mapping.discardTitle')}</span>
            <div className={styles.dirtyActions}>
              <Button variant="secondary" size="sm" onClick={() => setConfirmDiscard(false)}>
                {t('accountingExport.mapping.keepEditing')}
              </Button>
              <Button variant="danger" size="sm" onClick={onClose}>
                {t('accountingExport.mapping.discard')}
              </Button>
            </div>
          </div>
        )}

        {submitError && <Callout tone="crit">{submitError}</Callout>}

        <FormSection number="01" title={t('accountingExport.mapping.sectionDetails')} columns={2}>
          <TextField
            label={t('accountingExport.mapping.colSystemItem')}
            placeholder={t('accountingExport.mapping.systemItemPlaceholder')}
            value={values.systemItem}
            error={errors.systemItem ? t(errors.systemItem) : undefined}
            required
            disabled={saving}
            onChange={(e) => updateField('systemItem', e.target.value)}
          />
          <TextField
            label={t('accountingExport.mapping.colAccountCode')}
            placeholder={t('accountingExport.mapping.accountCodePlaceholder')}
            hint={t('accountingExport.mapping.accountCodeHint')}
            value={values.accountCode}
            error={errors.accountCode ? t(errors.accountCode) : undefined}
            inputClassName={styles.monoCode}
            required
            disabled={saving}
            onChange={(e) => updateField('accountCode', e.target.value)}
          />
          <FullWidth>
            <TextField
              label={t('accountingExport.mapping.colAccountName')}
              placeholder={t('accountingExport.mapping.accountNamePlaceholder')}
              value={values.accountName}
              error={errors.accountName ? t(errors.accountName) : undefined}
              required
              disabled={saving}
              onChange={(e) => updateField('accountName', e.target.value)}
            />
          </FullWidth>
        </FormSection>
      </form>
    </Dialog>
  );
}
