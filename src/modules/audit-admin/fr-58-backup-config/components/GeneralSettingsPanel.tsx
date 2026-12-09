'use client';

import { useSettingsForm } from '../hooks/useSettingsForm';
import { useSettingsSection } from '../hooks/useSettingsSection';
import { useText } from '../hooks/useText';
import { CURRENCIES, DATE_FORMATS, MONTHS, normalizeGeneral, validateGeneral } from '../schemas/generalSettings';
import {
  LANGUAGES,
  LENGTH_UNITS,
  type BackupErrorCode,
  type GeneralSettings,
} from '../types/backupConfig';
import { FormFooter, FormSection, FormState, SelectField, TextField } from './FormFields';
import styles from './SettingsPanel.module.css';

const F = 'backupConfig.config.general.'; 
const keep = (settings: GeneralSettings) => settings;

interface GeneralFormProps {
  initial: GeneralSettings;
  isSaving: boolean;
  errorCode: BackupErrorCode | null;
  onSave: (settings: GeneralSettings) => Promise<boolean>;
}

function GeneralForm({ initial, isSaving, errorCode, onSave }: GeneralFormProps) {
  const t = useText();
  const { draft, update, errors, isDirty, justSaved, submit, discard } = useSettingsForm<GeneralSettings, GeneralSettings>({
    saved: initial,
    toForm: keep,
    toValue: normalizeGeneral,
    validate: validateGeneral,
    onSave,
  });

  const labelled = (values: readonly string[], group: string) =>
    values.map((value) => ({ value, label: t(`${F}${group}.${value}`) }));

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <FormSection title={t(`${F}company`)}>
        <TextField
          label={t(`${F}field.companyName`)}
          value={draft.companyName}
          error={errors.companyName}
          autoComplete="organization"
          onChange={(value) => update({ companyName: value })}
        />
        <TextField
          label={t(`${F}field.registrationNo`)}
          value={draft.registrationNo}
          error={errors.registrationNo}
          mono
          onChange={(value) => update({ registrationNo: value })}
        />
        <TextField
          label={t(`${F}field.phone`)}
          type="tel"
          value={draft.phone}
          error={errors.phone}
          autoComplete="tel"
          onChange={(value) => update({ phone: value })}
        />
        <TextField
          label={t(`${F}field.email`)}
          type="email"
          value={draft.email}
          error={errors.email}
          autoComplete="email"
          onChange={(value) => update({ email: value })}
        />
        <TextField
          wide
          label={t(`${F}field.address`)}
          value={draft.address}
          error={errors.address}
          autoComplete="street-address"
          onChange={(value) => update({ address: value })}
        />
      </FormSection>

      <FormSection title={t(`${F}regional`)}>
        <SelectField
          label={t(`${F}field.currency`)}
          value={draft.currency}
          options={labelled(CURRENCIES, 'currency')}
          onChange={(value) => update({ currency: value })}
        />
        <SelectField
          label={t(`${F}field.dateFormat`)}
          value={draft.dateFormat}
          options={DATE_FORMATS.map((value) => ({ value, label: value }))}
          onChange={(value) => update({ dateFormat: value })}
        />
        <TextField
          label={t(`${F}field.timeZone`)}
          value={draft.timeZone}
          error={errors.timeZone}
          mono
          onChange={(value) => update({ timeZone: value })}
        />
        <SelectField
          label={t(`${F}field.lengthUnit`)}
          value={draft.lengthUnit}
          options={labelled(LENGTH_UNITS, 'lengthUnit')}
          onChange={(value) => update({ lengthUnit: value as GeneralSettings['lengthUnit'] })}
        />
        <SelectField
          label={t(`${F}field.language`)}
          value={draft.language}
          options={labelled(LANGUAGES, 'language')}
          onChange={(value) => update({ language: value as GeneralSettings['language'] })}
        />
        <SelectField
          label={t(`${F}field.fiscalYearStartMonth`)}
          value={String(draft.fiscalYearStartMonth)}
          options={MONTHS.map((month) => ({ value: String(month), label: t(`${F}month.${month}`) }))}
          onChange={(value) => update({ fiscalYearStartMonth: Number(value) })}
        />
      </FormSection>

      <FormFooter isDirty={isDirty} isSaving={isSaving} justSaved={justSaved} errorCode={errorCode} onDiscard={discard} />
    </form>
  );
}

export function GeneralSettingsPanel() {
  const { settings, isLoading, hasError, save, isSaving, errorCode, retry } = useSettingsSection('general');

  return (
    <FormState isLoading={isLoading} hasError={hasError} onRetry={retry}>
      {settings && <GeneralForm initial={settings} isSaving={isSaving} errorCode={errorCode} onSave={save} />}
    </FormState>
  );
}