'use client';

/** FR-13 · Add a species to the list, or change one (with a reason, kept in its history). */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { addSpecies, updateSpecies } from '../api/species';
import type { ProtectedSpecies, SpeciesAuthority, SpeciesFormValues, SpeciesStatus } from '../types/species';

import styles from './Species.module.css';
import { AUTHORITIES, SPECIES_STATUSES } from './status';

const FORM_ID = 'species-form';
const NAME_MAX = 60;
const REASON_MIN = 10;

type FieldErrors = Partial<Record<keyof SpeciesFormValues, string>>;

function validate(values: SpeciesFormValues, editing: boolean): FieldErrors {
  const errors: FieldErrors = {};
  const name = values.name.trim();
  if (!name) errors.name = 'validation.required';
  else if (name.length > NAME_MAX) errors.name = 'validation.tooLong';
  if (!values.status) errors.status = 'validation.required';
  if (!values.authority) errors.authority = 'validation.required';
  if (editing && values.reason.trim().length < REASON_MIN) errors.reason = 'speciesPage.error.reason';
  return errors;
}

export function SpeciesFormDialog({
  item,
  initialName,
  onClose,
  onSaved,
}: {
  /** The species to edit; leave out to add a new one. */
  item?: ProtectedSpecies;
  /** Name already filled in when adding. */
  initialName?: string;
  onClose: () => void;
  onSaved: (saved: ProtectedSpecies, created: boolean) => void;
}) {
  const t = useT();
  const { user } = useSession();
  const [values, setValues] = useState<SpeciesFormValues>({
    name: item?.name ?? initialName ?? '',
    scientificName: item?.scientificName ?? '',
    status: item?.status ?? '',
    authority: item?.authority ?? '',
    reference: item?.reference ?? '',
    reason: '',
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
    return key ? t(key, { max: NAME_MAX, min: REASON_MIN }) : undefined;
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validate(values, Boolean(item));
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setFailed(null);
    const input = {
      name: values.name,
      scientificName: values.scientificName,
      status: values.status as SpeciesStatus,
      authority: values.authority as SpeciesAuthority,
      reference: values.reference,
    };
    const by = user?.fullName ?? '';
    try {
      const saved = item
        ? await updateSpecies(item.id, input, values.reason, by, item.version)
        : await addSpecies(input, by);
      onSaved(saved, !item);
      onClose();
    } catch (err) {
      setFailed(err instanceof Error && err.message.includes('.') ? err.message : 'common.saveError');
      setSaving(false);
    }
  }

  const changesStatus = item && values.status && values.status !== item.status;

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('speciesPage.eyebrow')}
      title={item ? t('speciesPage.editTitle', { name: item.name }) : t('speciesPage.addTitle')}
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
        {failed && <Callout tone="crit">{t(failed, { min: REASON_MIN })}</Callout>}

        <FormSection number="01" title={t('speciesPage.section.details')}>
          <TextField
            label={t('speciesPage.field.name')}
            hint={t('speciesPage.field.nameHint')}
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
            options={SPECIES_STATUSES.map((st) => ({ value: st, label: t(`speciesPage.status.${st}`) }))}
            placeholder={t('speciesPage.selectStatus')}
            value={values.status}
            onChange={set('status')}
            error={errorText('status')}
            hint={values.status ? t(`speciesPage.effect.${values.status}`) : undefined}
            required
          />
          <SelectField
            label={t('speciesPage.field.authority')}
            options={AUTHORITIES.map((a) => ({ value: a, label: t(`speciesPage.authority.${a}`) }))}
            placeholder={t('speciesPage.selectAuthority')}
            value={values.authority}
            onChange={set('authority')}
            error={errorText('authority')}
            required
          />
          <FullWidth>
            <TextField
              label={t('speciesPage.field.reference')}
              hint={t('speciesPage.field.referenceHint')}
              value={values.reference}
              onChange={set('reference')}
            />
          </FullWidth>
          {item && (
            <FullWidth>
              <TextField
                label={t('speciesPage.field.reason')}
                hint={t('speciesPage.field.reasonHint', { min: REASON_MIN })}
                value={values.reason}
                onChange={set('reason')}
                error={errorText('reason')}
                required
              />
            </FullWidth>
          )}
          {changesStatus && item.treesFlagged > 0 && (
            <FullWidth>
              <Callout tone="warn">{t('speciesPage.statusChangeWarn', { count: item.treesFlagged })}</Callout>
            </FullWidth>
          )}
        </FormSection>
      </form>
    </Dialog>
  );
}
