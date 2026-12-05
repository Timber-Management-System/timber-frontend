'use client';

import { useSettingsForm } from '../hooks/useSettingsForm';
import { useSettingsSection } from '../hooks/useSettingsSection';
import { useText } from '../hooks/useText';
import { toSecurity, toSecurityForm, validateSecurity, SECURITY_RANGES, type SecurityForm } from '../schemas/securitySettings';
import type { BackupErrorCode, SecuritySettings } from '../types/backupConfig';
import { CheckField, FormFooter, FormSection, FormState, SwitchField, TextField } from './FormFields';
import styles from './SettingsPanel.module.css';

const S = 'backupConfig.config.security.';

interface SecurityFormProps {
  initial: SecuritySettings;
  isSaving: boolean;
  errorCode: BackupErrorCode | null;
  onSave: (settings: SecuritySettings) => Promise<boolean>;
}

function SecurityFormView({ initial, isSaving, errorCode, onSave }: SecurityFormProps) {
  const t = useText();
  const { draft, update, errors, isDirty, justSaved, submit, discard } = useSettingsForm<SecuritySettings, SecurityForm>({
    saved: initial,
    toForm: toSecurityForm,
    toValue: toSecurity,
    validate: validateSecurity,
    onSave,
  });

  const numberField = (field: keyof typeof SECURITY_RANGES) => (
    <TextField
      label={t(`${S}field.${field}`)}
      type="number"
      inputMode="numeric"
      min={SECURITY_RANGES[field].min}
      max={SECURITY_RANGES[field].max}
      step={1}
      value={draft[field]}
      error={errors[field]}
      onChange={(value) => update({ [field]: value })}
    />
  );

  const setMfaForAll = (on: boolean) => update(on ? { mfaForAll: true, mfaForAdmins: true } : { mfaForAll: false });

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <FormSection title={t(`${S}login`)}>
        {numberField('sessionTimeoutMinutes')}
        {numberField('maxFailedLogins')}
        {numberField('lockoutMinutes')}
      </FormSection>

      <FormSection
        title={t(`${S}password`)}
        footer={
          <>
            <CheckField
              label={t(`${S}rule.requireUppercase`)}
              checked={draft.requireUppercase}
              onChange={(checked) => update({ requireUppercase: checked })}
            />
            <CheckField
              label={t(`${S}rule.requireNumber`)}
              checked={draft.requireNumber}
              onChange={(checked) => update({ requireNumber: checked })}
            />
            <CheckField
              label={t(`${S}rule.requireSpecialChar`)}
              checked={draft.requireSpecialChar}
              onChange={(checked) => update({ requireSpecialChar: checked })}
            />
          </>
        }
      >
        {numberField('passwordMinLength')}
        {numberField('passwordExpiryDays')}
        {numberField('passwordHistoryCount')}
      </FormSection>

      <FormSection title={t(`${S}mfa`)}>
        <SwitchField
          label={t(`${S}mfaFor.admins`)}
          hint={t(`${S}mfaFor.adminsHint`)}
          checked={draft.mfaForAdmins}
          disabled={draft.mfaForAll}
          onChange={(checked) => update({ mfaForAdmins: checked })}
        />
        <SwitchField label={t(`${S}mfaFor.all`)} checked={draft.mfaForAll} onChange={setMfaForAll} />
      </FormSection>

      <p className={styles.note}>{t(`${S}applies`)}</p>

      <FormFooter isDirty={isDirty} isSaving={isSaving} justSaved={justSaved} errorCode={errorCode} onDiscard={discard} />
    </form>
  );
}

export function SecuritySettingsPanel() {
  const { settings, isLoading, hasError, save, isSaving, errorCode, retry } = useSettingsSection('security');

  return (
    <FormState isLoading={isLoading} hasError={hasError} onRetry={retry}>
      {settings && <SecurityFormView initial={settings} isSaving={isSaving} errorCode={errorCode} onSave={save} />}
    </FormState>
  );
}