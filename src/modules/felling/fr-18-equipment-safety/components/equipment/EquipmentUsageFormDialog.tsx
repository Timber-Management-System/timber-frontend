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
import { Callout } from '@/shared/components/ui/Callout';
import { tableStyles } from '@/shared/components/ui/DataTable';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';

import { useFr18T } from '../../i18n/t';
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
import { fieldBinder, workOrderOptions } from '../common/FormField';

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
  const t = useFr18T();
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

  const field = fieldBinder({ t, values, errors, set, fid });
  const f = (key: string) => t(`equipment.fields.${key}`);
  const breakdown = values.condition === 'BREAKDOWN';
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
          <div className={styles.full}>
            <Callout tone="warn" title={t('workflow.returnNote')}>
              {record.returnNote}
            </Callout>
          </div>
        )}

        <TextField type="date" max={todayIso()} {...field('usageDate', f('usageDate'))} />
        <SelectField
          {...field('workOrderRef', f('workOrderRef'))}
          placeholder={t('common.selectPlaceholder')}
          options={workOrderOptions(workOrders)}
        />
        <TextField
          className={styles.full}
          label={f('site')}
          value={site ? `${site.siteName} (${site.siteRef})` : ''}
          placeholder={t('common.none')}
          readOnly
        />

        <SelectField
          {...field('equipmentType', f('equipmentType'))}
          placeholder={t('common.selectPlaceholder')}
          options={EQUIPMENT_TYPES.map((type) => ({ value: type, label: t(`equipment.types.${type}`) }))}
        />
        <TextField
          {...field('equipmentCode', f('equipmentCode'), { hint: f('equipmentCodeHint') })}
          inputClassName={tableStyles.mono}
          maxLength={LIMITS.equipmentCode}
          autoComplete="off"
        />
        <TextField
          className={styles.full}
          {...field('operatorName', f('operatorName'))}
          maxLength={LIMITS.operatorName}
          autoComplete="off"
        />

        <TextField type="time" {...field('startTime', f('startTime'))} />
        <TextField type="time" {...field('endTime', f('endTime'))} />
        <p className={`${styles.full} ${styles.hours}`} aria-live="polite">
          {f('hoursUsed')}: <strong>{hours === null ? t('common.none') : formatNumber(hours)}</strong>
        </p>

        <TextField
          type="number"
          inputMode="decimal"
          min={0}
          max={LIMITS.fuelLitres}
          step="0.1"
          {...field('fuelLitres', f('fuelLitres'), { optional: true })}
        />
        <SelectField
          {...field('condition', f('condition'))}
          options={EQUIPMENT_CONDITIONS.map((c) => ({ value: c, label: t(`equipment.conditions.${c}`) }))}
        />
        <TextAreaField
          className={styles.full}
          {...field('notes', f('notes'), {
            optional: !breakdown,
            hint: breakdown ? f('notesHintBreakdown') : undefined,
          })}
          maxLength={LIMITS.notes}
        />

        {failed && (
          <div className={styles.full}>
            <Callout tone="crit">{t('common.actionError')}</Callout>
          </div>
        )}
      </form>
    </Dialog>
  );
}
