'use client';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { Checkbox, RadioGroup } from '@/shared/components/ui/Checkbox';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ConnectionField, ValidationErrors } from '../../schemas/accounting-export.schema';
import type {
  AccountingConnectionConfig,
  AccountingSystem,
  ConnectionTestResult,
  ExportMode,
  ExportSchedule,
  ExportScopeKey,
} from '../../types/accounting-export.types';
import { ACCOUNTING_SYSTEMS, EXPORT_MODES, EXPORT_SCHEDULES, EXPORT_SCOPES, formatRunTimestamp } from '../status';
import styles from '../AccountingExportPage.module.css';

export interface ConnectionCardProps {
  config: AccountingConnectionConfig;
  canEdit: boolean;
  isDirty: boolean;
  saving: boolean;
  errors: ValidationErrors<ConnectionField>;
  testResult: ConnectionTestResult | null;
  onChange: (next: AccountingConnectionConfig) => void;
  onReset: () => void;
  onSave: () => void;
}

export function ConnectionCard({
  config,
  canEdit,
  isDirty,
  saving,
  errors,
  testResult,
  onChange,
  onReset,
  onSave,
}: ConnectionCardProps) {
  const t = useT();
  const locale = useLocale();

  const systemOptions = ACCOUNTING_SYSTEMS.map((value) => ({
    value,
    label: t(`accountingExport.systems.${value}`),
  }));

  const modeOptions = EXPORT_MODES.map((value) => ({
    value,
    label: t(`accountingExport.modes.${value}`),
  }));

  const scheduleOptions = EXPORT_SCHEDULES.map((value) => ({
    value,
    label: t(`accountingExport.schedules.${value}`),
  }));

  function toggleScope(scope: ExportScopeKey, checked: boolean) {
    const nextScopes = checked
      ? Array.from(new Set([...config.scopes, scope]))
      : config.scopes.filter((s) => s !== scope);
    onChange({ ...config, scopes: nextScopes });
  }

  return (
    <Card title={t('accountingExport.connection.title')}>
      <div className={styles.connectionBody}>
        {testResult && (
          <Callout tone={testResult.ok ? 'ok' : 'crit'}>
            {testResult.ok
              ? t(testResult.messageKey, {
                  system: t(`accountingExport.systems.${testResult.system}`),
                  ms: testResult.latencyMs,
                })
              : t('accountingExport.testResult.failed')}
          </Callout>
        )}

        <div className={styles.twoColGrid}>
          <SelectField
            label={t('accountingExport.connection.system')}
            options={systemOptions}
            value={config.system}
            disabled={!canEdit || saving}
            onChange={(e) => onChange({ ...config, system: e.target.value as AccountingSystem })}
          />

          <fieldset className={styles.fieldsetReset} disabled={!canEdit || saving}>
            <RadioGroup
              legend={t('accountingExport.connection.mode')}
              name="accounting-export-mode"
              options={modeOptions}
              value={config.mode}
              inline
              onChange={(val) => onChange({ ...config, mode: val as ExportMode })}
            />
          </fieldset>
        </div>

        <div className={styles.scopeSection}>
          <span className={styles.fieldLabel}>{t('accountingExport.connection.exportScopes')}</span>
          <div className={styles.scopeRow}>
            {EXPORT_SCOPES.map((scope) => (
              <Checkbox
                key={scope}
                label={t(`accountingExport.scopes.${scope}`)}
                checked={config.scopes.includes(scope)}
                disabled={!canEdit || saving}
                onChange={(e) => toggleScope(scope, e.target.checked)}
              />
            ))}
          </div>
          {errors.scopes && (
            <p className={styles.inlineError} role="alert">
              {t(errors.scopes)}
            </p>
          )}
        </div>

        <div className={styles.twoColGrid}>
          <div className={styles.periodInputs}>
            <TextField
              label={t('accountingExport.connection.periodStart')}
              type="date"
              value={config.periodStart}
              disabled={!canEdit || saving}
              error={errors.periodStart ? t(errors.periodStart) : undefined}
              onChange={(e) => onChange({ ...config, periodStart: e.target.value })}
            />
            <TextField
              label={t('accountingExport.connection.periodEnd')}
              type="date"
              value={config.periodEnd}
              min={config.periodStart || undefined}
              disabled={!canEdit || saving}
              error={errors.periodEnd ? t(errors.periodEnd) : undefined}
              onChange={(e) => onChange({ ...config, periodEnd: e.target.value })}
            />
          </div>

          <SelectField
            label={t('accountingExport.connection.schedule')}
            options={scheduleOptions}
            value={config.schedule}
            disabled={!canEdit || saving}
            onChange={(e) => onChange({ ...config, schedule: e.target.value as ExportSchedule })}
          />
        </div>

        {config.mode === 'API_SYNC' && <Callout tone="info">{t('accountingExport.connection.apiSyncNotice')}</Callout>}

        {canEdit && isDirty && (
          <div className={styles.dirtyBar} role="status">
            <span className={styles.dirtyText}>{t('accountingExport.connection.unsavedChanges')}</span>
            <div className={styles.dirtyActions}>
              <Button variant="ghost" size="sm" disabled={saving} onClick={onReset}>
                {t('accountingExport.connection.reset')}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Icon name="check" size={16} />}
                loading={saving}
                onClick={onSave}
              >
                {t('accountingExport.connection.saveSettings')}
              </Button>
            </div>
          </div>
        )}

        {config.updatedAt && config.updatedBy && (
          <p className={styles.connectionMeta}>
            {t('accountingExport.connection.lastSaved', {
              user: config.updatedBy,
              time: formatRunTimestamp(config.updatedAt, locale),
            })}
          </p>
        )}
      </div>
    </Card>
  );
}
