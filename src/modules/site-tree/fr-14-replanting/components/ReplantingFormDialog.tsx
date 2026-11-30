
'use client';

import { useState, type FormEvent } from 'react';

import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { TextField } from '@/shared/components/ui/TextField';
import { SelectField } from '@/shared/components/ui/SelectField';
import { Button } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type {
  ReplantingRecord,
  ReplantingCreateInput,
} from '../types/replanting.types';

import {
  validateReplantingCreate,
  type FieldErrors,
} from '../schemas/replanting.schema';

import {
  createReplantingRecord,
  updateReplantingRecord,
} from '../api/replanting.api';

interface ReplantingFormDialogProps {
  item?: ReplantingRecord;
  onClose: () => void;
  onSaved: (record: ReplantingRecord) => void;
}

export function ReplantingFormDialog({
  item,
  onClose,
  onSaved,
}: ReplantingFormDialogProps) {
  const t = useT();

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [errors, setErrors] = useState<FieldErrors<ReplantingCreateInput>>({});

  const [form, setForm] = useState<ReplantingCreateInput>({
    plantingDate: item?.plantingDate ?? '',
    site: item?.site ?? '',
    species: item?.species ?? '',
    treeCount: item?.treeCount ?? 0,
    responsibleTeam: item?.responsibleTeam ?? '',
    status: item?.status ?? '',
  });

  function updateField<K extends keyof ReplantingCreateInput>(
    field: K,
    value: ReplantingCreateInput[K],
  ) {
    setForm((previous) => ({ ...previous, [field]: value }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (saving) return;

    const validationErrors = validateReplantingCreate(form);
    setErrors(validationErrors);
    setSaveError('');

    if (Object.keys(validationErrors).length > 0) return;

    setSaving(true);

    try {
      const savedRecord = item
        ? await updateReplantingRecord(item.id, form)
        : await createReplantingRecord(form);

      onSaved(savedRecord);
    } catch {
      setSaveError(t('replanting.form.saveError'));
      setSaving(false);
    }
  }

  const siteOptions = ['Site A', 'Site B', 'Site C'].map((value) => ({
    value,
    label: value,
  }));

  const speciesOptions = ['Teak', 'Mahogany', 'Pine'].map((value) => ({
    value,
    label: value,
  }));

  const statusOptions = ['Pending', 'In Progress', 'Completed'].map((value) => ({
    value,
    label: value,
  }));

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={t('replanting.form.eyebrow')}
      title={
        item
          ? t('replanting.form.editTitle')
          : t('replanting.form.addTitle')
      }
      description={t('replanting.form.description')}
      size="lg"
      bodyTone="sections"
      closeLabel={t('common.close')}
      dismissible
      closeOnEscape={false}
      footer={
        <Button
          type="submit"
          form="replanting-form"
          loading={saving}
          disabled={saving}
        >
          {saving
            ? t('common.saving')
            : t('common.save')}
        </Button>
      }
    >
      <form id="replanting-form" onSubmit={handleSubmit} noValidate>
        <FormSection
          number="01"
          title={t('replanting.form.sectionTitle')}
          description={t('replanting.form.sectionDescription')}
          columns={2}
        >
          <TextField
            label={t('replanting.fields.plantingDate')}
            type="date"
            value={form.plantingDate}
            onChange={(e) => updateField('plantingDate', e.target.value)}
            error={errors.plantingDate ? t(errors.plantingDate) : undefined}
            required
          />

          <SelectField
            label={t('replanting.fields.site')}
            options={siteOptions}
            placeholder={t('common.select')}
            value={form.site}
            onChange={(e) => updateField('site', e.target.value)}
            error={errors.site ? t(errors.site) : undefined}
            required
          />

          <SelectField
            label={t('replanting.fields.species')}
            options={speciesOptions}
            placeholder={t('common.select')}
            value={form.species}
            onChange={(e) => updateField('species', e.target.value)}
            error={errors.species ? t(errors.species) : undefined}
            required
          />

          <TextField
            label={t('replanting.fields.treeCount')}
            type="number"
            min="1"
            placeholder={t('replanting.fields.treeCountPlaceholder')}
            value={form.treeCount === 0 ? '' : String(form.treeCount)}
            onChange={(e) =>
              updateField(
                'treeCount',
                e.target.value === '' ? 0 : Number(e.target.value),
              )
            }
            error={errors.treeCount ? t(errors.treeCount) : undefined}
            required
          />

          <TextField
            label={t('replanting.fields.responsibleTeam')}
            placeholder={t('replanting.fields.responsibleTeamPlaceholder')}
            value={form.responsibleTeam}
            onChange={(e) => updateField('responsibleTeam', e.target.value)}
            error={
              errors.responsibleTeam
                ? t(errors.responsibleTeam)
                : undefined
            }
            required
          />

          <SelectField
            label={t('replanting.fields.status')}
            options={statusOptions}
            placeholder={t('common.select')}
            value={form.status}
            onChange={(e) => updateField('status', e.target.value)}
            error={errors.status ? t(errors.status) : undefined}
            required
          />
        </FormSection>

        {saveError && (
          <p role="alert">
            {saveError}
          </p>
        )}
      </form>
    </Dialog>
  );
}
