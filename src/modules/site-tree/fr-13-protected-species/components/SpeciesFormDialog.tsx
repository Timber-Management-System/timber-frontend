'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type {
  ProtectedSpecies,
  SpeciesAuthority,
  SpeciesFormValues,
  SpeciesInput,
  SpeciesStatus,
} from '../types/species';

import styles from './SpeciesTable.module.css';

const FORM_ID = 'species-form';
const NAME_MAX = 60;

type FieldErrors = Partial<Record<keyof SpeciesFormValues, string>>;

function validate(values: SpeciesFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  if (!name) {
    errors.name = 'validation.required';
  } else if (name.length > NAME_MAX) {
    errors.name = 'validation.tooLong';
  }
  if (!values.status) {
    errors.status = 'validation.required';
  }
  if (!values.authority) {
    errors.authority = 'validation.required';
  }
  return errors;
}

interface SpeciesFormDialogProps {
  /** The species to edit; leave out to add a new one. */
  item?: ProtectedSpecies;
  /** Returns an error message key, or null when saved. */
  onSubmit: (input: SpeciesInput) => Promise<string | null>;
  onClose: () => void;
}

export function SpeciesFormDialog({ item, onSubmit, onClose }: SpeciesFormDialogProps) {
  const t = useT();
  const [values, setValues] = useState<SpeciesFormValues>({
    name: item?.name ?? '',
    scientificName: item?.scientificName ?? '',
    status: item?.status ?? '',
    authority: item?.authority ?? '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (field: keyof SpeciesFormValues) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (errors[field]) setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  const errorText = (field: keyof SpeciesFormValues) => {
    const key = errors[field];
    return key ? t(key, { max: NAME_MAX }) : undefined;
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    setFailed(null);
    const errorKey = await onSubmit({
      name: values.name,
      scientificName: values.scientificName,
      status: values.status as SpeciesStatus,
      authority: values.authority as SpeciesAuthority,
    });
    setSaving(false);
    if (errorKey) {
      setFailed(errorKey);
    } else {
      onClose();
    }
  }

  const statusOptions = [
    { value: 'PROTECTED', label: t('speciesPage.status.protected') },
    { value: 'RESTRICTED', label: t('speciesPage.status.restricted') },
  ];
  const authorityOptions = [
    { value: 'FOREST', label: t('speciesPage.authority.forest') },
    { value: 'WILDLIFE', label: t('speciesPage.authority.wildlife') },
    { value: 'OTHER', label: t('speciesPage.authority.other') },
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('speciesPage.eyebrow')}
      title={
        item
          ? t('speciesPage.editTitle', { name: item.name })
          : t('speciesPage.addTitle')
      }
      description={t('speciesPage.formDescription')}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          {item ? t('common.saveChanges') : t('speciesPage.addSubmit')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{t(failed)}</Callout>}

        <FormSection number="01" title={t('speciesPage.section.details')}>
          <TextField
            label={t('speciesPage.field.name')}
            value={values.name}
            onChange={set('name')}
            error={errorText('name')}
            maxLength={NAME_MAX}
            required
            autoFocus
          />
          <TextField
            label={t('speciesPage.field.scientificName')}
            value={values.scientificName}
            onChange={set('scientificName')}
          />
        </FormSection>

        <FormSection number="02" title={t('speciesPage.section.protection')}>
          <SelectField
            label={t('speciesPage.field.status')}
            options={statusOptions}
            placeholder={t('speciesPage.selectStatus')}
            value={values.status}
            onChange={set('status')}
            error={errorText('status')}
            required
          />
          <SelectField
            label={t('speciesPage.field.authority')}
            options={authorityOptions}
            placeholder={t('speciesPage.selectAuthority')}
            value={values.authority}
            onChange={set('authority')}
            error={errorText('authority')}
            required
          />
        </FormSection>
      </form>
    </Dialog>
  );
}