'use client';

/**
 * "New usage record" and "Edit record" popups (Field supervisor only: C and U in proposal §12).
 *   New  → Cancel / Save    (saved as a Draft)
 *   Edit → Cancel / Update  (keeps the record's status)
 * The popup closes only after the save succeeds. The parent remounts this component (key) on every
 * open, so the form always starts fresh.
 */
import { useState, type ChangeEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';

import { t } from '../../i18n/t';
import {
  emptyEquipmentUsageForm,
  equipmentUsageToForm,
  formToEquipmentUsageInput,
  hasErrors,
  LIMITS,
  validateEquipmentUsage,
  type EquipmentUsageFormValues,
  type FieldErrors,
} from '../../schemas/equipment-usage.schema';
import {
  EQUIPMENT_CONDITIONS,
  EQUIPMENT_TYPES,
  type EquipmentUsage,
  type EquipmentUsageInput,
  type WorkOrderOption,
} from '../../types/equipment-usage.types';
import { formatNumber, hoursBetween, todayIso } from '../../utils/time';
import { Dialog } from '../common/Dialog';
import { describedBy, fieldStyles, FormField } from '../common/FormField';

import { UsageStatusBadge } from './badges';
import styles from '../common/form-layout.module.css';

interface Props {
  open: boolean;
  /** null = new record. */
  record: EquipmentUsage | null;
  workOrders: WorkOrderOption[];
  onSave: (input: EquipmentUsageInput) => Promise<unknown>;
  onClose: () => void;
}

type Values = EquipmentUsageFormValues;
const FORM_ID = 'fr18-equipment-form';
const fid = (name: keyof Values) => `fr18-eq-${name}`;

export function EquipmentUsageFormDialog({ open, record, workOrders, onSave, onClose }: Props) {
  const [values, setValues] = useState<Values>(() =>
    record ? equipmentUsageToForm(record) : emptyEquipmentUsageForm(),
  );
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const site = workOrders.find((w) => w.reference === values.workOrderRef);
  const hours = hoursBetween(values.startTime, values.endTime);

  function set<K extends keyof Values>(name: K) {
    return (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const next = { ...values, [name]: event.target.value };
      setValues(next);
      // After the first save attempt, re-validate as the user fixes things.
      if (attempted) setErrors(validateEquipmentUsage(next));
    };
  }

  async function save() {
    setAttempted(true);
    const found = validateEquipmentUsage(values);
    setErrors(found);
    if (hasErrors(found)) {
      const first = Object.keys(found)[0] as keyof Values;
      document.getElementById(fid(first))?.focus();
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      await onSave(formToEquipmentUsageInput(values));
      // Close only after a successful save; the parent refreshes the table.
      onClose();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  const control = (name: keyof Values, hint = false) => ({
    id: fid(name),
    className: fieldStyles.control,
    value: values[name],
    onChange: set(name),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': describedBy(fid(name), { hint, error: Boolean(errors[name]) }),
  });

  const title = record ? t('equipment.editTitle', { reference: record.reference }) : t('equipment.newTitle');

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      meta={record && <UsageStatusBadge status={record.status} />}
      busy={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={FORM_ID} loading={saving}>
            {record ? t('common.update') : t('common.save')}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        noValidate
        className={styles.grid}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {record?.returnNote && record.status === 'DRAFT' && (
          <p className={`${styles.full} ${styles.notice}`} role="note">
            <strong>{t('workflow.returnNote')}:</strong> {record.returnNote}
          </p>
        )}

        <FormField htmlFor={fid('usageDate')} label={t('equipment.fields.usageDate')} error={errors.usageDate}>
          <input type="date" max={todayIso()} {...control('usageDate')} />
        </FormField>

        <FormField htmlFor={fid('workOrderRef')} label={t('equipment.fields.workOrderRef')} error={errors.workOrderRef}>
          <select {...control('workOrderRef')} className={`${fieldStyles.control} ${fieldStyles.mono}`}>
            <option value="">{t('common.selectPlaceholder')}</option>
            {workOrders.map((w) => (
              <option key={w.reference} value={w.reference}>
                {w.reference}
              </option>
            ))}
          </select>
        </FormField>

        <FormField htmlFor="fr18-eq-site" label={t('equipment.fields.site')} className={styles.full}>
          <input
            id="fr18-eq-site"
            className={fieldStyles.control}
            value={site ? `${site.siteName} (${site.siteRef})` : ''}
            placeholder={t('common.none')}
            readOnly
          />
        </FormField>

        <FormField
          htmlFor={fid('equipmentType')}
          label={t('equipment.fields.equipmentType')}
          error={errors.equipmentType}
        >
          <select {...control('equipmentType')}>
            <option value="">{t('common.selectPlaceholder')}</option>
            {EQUIPMENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`equipment.types.${type}`)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          htmlFor={fid('equipmentCode')}
          label={t('equipment.fields.equipmentCode')}
          hint={t('equipment.fields.equipmentCodeHint')}
          error={errors.equipmentCode}
        >
          <input
            {...control('equipmentCode', true)}
            className={`${fieldStyles.control} ${fieldStyles.mono}`}
            maxLength={LIMITS.equipmentCode}
            autoComplete="off"
          />
        </FormField>

        <FormField
          htmlFor={fid('operatorName')}
          label={t('equipment.fields.operatorName')}
          error={errors.operatorName}
          className={styles.full}
        >
          <input {...control('operatorName')} maxLength={LIMITS.operatorName} autoComplete="off" />
        </FormField>

        <FormField htmlFor={fid('startTime')} label={t('equipment.fields.startTime')} error={errors.startTime}>
          <input type="time" {...control('startTime')} />
        </FormField>

        <FormField htmlFor={fid('endTime')} label={t('equipment.fields.endTime')} error={errors.endTime}>
          <input type="time" {...control('endTime')} />
        </FormField>

        <p className={`${styles.full} ${styles.hours}`} aria-live="polite">
          {t('equipment.fields.hoursUsed')}: <strong>{hours === null ? t('common.none') : formatNumber(hours)}</strong>
        </p>

        <FormField
          htmlFor={fid('fuelLitres')}
          label={t('equipment.fields.fuelLitres')}
          optional
          error={errors.fuelLitres}
        >
          <input
            type="number"
            inputMode="decimal"
            min={0}
            max={LIMITS.fuelLitres}
            step="0.1"
            {...control('fuelLitres')}
          />
        </FormField>

        <FormField htmlFor={fid('condition')} label={t('equipment.fields.condition')} error={errors.condition}>
          <select {...control('condition')}>
            {EQUIPMENT_CONDITIONS.map((c) => (
              <option key={c} value={c}>
                {t(`equipment.conditions.${c}`)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          htmlFor={fid('notes')}
          label={t('equipment.fields.notes')}
          optional={values.condition !== 'BREAKDOWN'}
          hint={values.condition === 'BREAKDOWN' ? t('equipment.fields.notesHintBreakdown') : undefined}
          error={errors.notes}
          className={styles.full}
        >
          <textarea {...control('notes', values.condition === 'BREAKDOWN')} maxLength={LIMITS.notes} />
        </FormField>

        {failed && (
          <p role="alert" className={`${styles.full} ${fieldStyles.error}`}>
            {t('common.actionError')}
          </p>
        )}
      </form>
    </Dialog>
  );
}
