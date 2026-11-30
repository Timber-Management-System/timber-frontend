'use client';

/**
 * Add species popup (S-18.21). Two sections: names and legal status. The calculation
 * properties (density, yield, allowed grades) are filled in on the species detail page.
 * Render it only while open, so the form always starts fresh.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { RadioGroup } from '@/shared/components/ui/Checkbox';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { createSpecies, speciesErrorCode } from '../api/species.api';
import {
  NAME_MAX,
  TRADE_GROUPS,
  emptySpeciesValues,
  toSpeciesInput,
  validateSpecies,
  type FieldErrors,
} from '../schemas/species.schema';
import type { Species, SpeciesErrorCode, SpeciesFormValues } from '../types/species.types';

const FORM_ID = 'species-add-form';
const GROUP_OPTIONS = TRADE_GROUPS.map((g) => ({ value: g, label: g }));

export function SpeciesFormDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (species: Species) => void }) {
  const t = useT();
  const [values, setValues] = useState<SpeciesFormValues>(emptySpeciesValues());
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<SpeciesErrorCode | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof SpeciesFormValues>(field: K, value: SpeciesFormValues[K]) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };
  const text = (field: keyof SpeciesFormValues) => (e: { target: { value: string } }) =>
    set(field, (field === 'code' ? e.target.value.toUpperCase() : e.target.value) as never);
  const errorText = (field: keyof SpeciesFormValues) => errors[field] && t(errors[field], { max: NAME_MAX });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const found = validateSpecies(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setFailure(null);
    try {
      onSaved(await createSpecies(toSpeciesInput(values)));
      onClose();
    } catch (err) {
      const code = speciesErrorCode(err);
      if (code === 'DUPLICATE_CODE') setErrors({ code: 'masterData.species.errors.DUPLICATE_CODE' });
      else setFailure(code);
    } finally {
      setSaving(false);
    }
  }

  const yesNo = [
    { value: 'yes', label: t('masterData.yes') },
    { value: 'no', label: t('masterData.no') },
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('masterData.title')}
      title={t('masterData.species.add')}
      description={t('masterData.species.addDescription')}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          {t('masterData.species.add')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate style={{ display: 'contents' }}>
        {failure && <Callout tone="crit">{t(`masterData.species.errors.${failure}`)}</Callout>}
        <FormSection number="01" title={t('masterData.species.section.names')}>
          <TextField
            label={t('masterData.species.field.code')}
            hint={t('masterData.species.field.codeHint')}
            value={values.code}
            onChange={text('code')}
            error={errorText('code')}
            maxLength={6}
            required
            autoFocus
          />
          <TextField
            label={t('masterData.species.field.scientific')}
            value={values.scientificName}
            onChange={text('scientificName')}
          />
          <TextField
            label={t('masterData.species.field.english')}
            value={values.nameEn}
            onChange={text('nameEn')}
            error={errorText('nameEn')}
            maxLength={NAME_MAX}
            required
          />
          <SelectField
            label={t('masterData.species.field.group')}
            options={GROUP_OPTIONS}
            placeholder={t('masterData.species.field.selectGroup')}
            value={values.tradeGroup}
            onChange={text('tradeGroup')}
            error={errorText('tradeGroup')}
            required
          />
          <TextField
            label={t('masterData.species.field.sinhala')}
            value={values.nameSi}
            onChange={text('nameSi')}
            lang="si"
          />
          <TextField
            label={t('masterData.species.field.tamil')}
            value={values.nameTa}
            onChange={text('nameTa')}
            lang="ta"
          />
        </FormSection>
        <FormSection number="02" title={t('masterData.species.section.legal')}>
          <RadioGroup
            legend={t('masterData.species.field.protected')}
            name="protected"
            inline
            options={yesNo}
            value={values.protectedSpecies ? 'yes' : 'no'}
            onChange={(v) => set('protectedSpecies', v === 'yes')}
          />
          <RadioGroup
            legend={t('masterData.species.field.permit')}
            name="permit"
            inline
            options={yesNo}
            value={values.specialPermit ? 'yes' : 'no'}
            onChange={(v) => set('specialPermit', v === 'yes')}
          />
          <FullWidth>
            <TextField
              label={t('masterData.species.field.reference')}
              placeholder={t('masterData.species.field.referencePlaceholder')}
              value={values.legalReference}
              onChange={text('legalReference')}
            />
          </FullWidth>
        </FormSection>
      </form>
    </Dialog>
  );
}
