'use client';

/**
 * "New labour record" and "Edit record" popups (Field supervisor only: C and U in proposal §12).
 *   New  → Cancel / Save    (saved as a Draft)
 *   Edit → Cancel / Update  (keeps the record's status)
 * Absent / leave hides the time fields: no hours or overtime are recorded for those days.
 * The parent remounts this component (key) on every open, so the form always starts fresh.
 */
import { useState, type ChangeEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { tableStyles } from '@/shared/components/ui/DataTable';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';

import { useFr18T } from '../../i18n/t';
import { hasErrors, type FieldErrors } from '../../schemas/common';
import {
  emptyLabourRecordForm,
  formToLabourRecordInput,
  isWorking,
  LABOUR_LIMITS,
  labourRecordToForm,
  validateLabourRecord,
  type LabourRecordFormValues,
} from '../../schemas/labour-record.schema';
import {
  ATTENDANCE_TYPES,
  WORKER_ROLES,
  type LabourRecord,
  type LabourRecordInput,
} from '../../types/labour-record.types';
import type { WorkOrderOption } from '../../types/workflow.types';
import { formatNumber, hoursBetween, todayIso } from '../../utils/time';
import { Dialog } from '../common/Dialog';
import styles from '../common/form-layout.module.css';
import { fieldBinder, workOrderOptions } from '../common/FormField';
import { RecordStatusBadge } from '../common/RecordStatusBadge';

interface Props {
  open: boolean;
  /** null = new record. */
  record: LabourRecord | null;
  workOrders: WorkOrderOption[];
  onSave: (input: LabourRecordInput) => Promise<unknown>;
  onClose: () => void;
}

type Values = LabourRecordFormValues;
const FORM_ID = 'fr18-labour-form';
const fid = (name: keyof Values) => `fr18-lab-${name}`;

export function LabourRecordFormDialog({ open, record, workOrders, onSave, onClose }: Props) {
  const t = useFr18T();
  const [values, setValues] = useState<Values>(() => (record ? labourRecordToForm(record) : emptyLabourRecordForm()));
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const site = workOrders.find((w) => w.reference === values.workOrderRef);
  const working = isWorking(values.attendance);
  const hours = hoursBetween(values.startTime, values.endTime);
  const f = (key: string) => t(`labour.fields.${key}`);

  function set(name: keyof Values) {
    return (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const next = { ...values, [name]: event.target.value };
      setValues(next);
      // After the first save attempt, re-validate as the user fixes things.
      if (attempted) setErrors(validateLabourRecord(next));
    };
  }

  async function save() {
    setAttempted(true);
    const found = validateLabourRecord(values);
    setErrors(found);
    if (hasErrors(found)) {
      const first = Object.keys(found)[0] as keyof Values;
      document.getElementById(fid(first))?.focus();
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      await onSave(formToLabourRecordInput(values));
      // Close only after a successful save; the parent refreshes the table.
      onClose();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  const field = fieldBinder({ t, values, errors, set, fid });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={record ? t('labour.editTitle', { reference: record.reference }) : t('labour.newTitle')}
      meta={record && <RecordStatusBadge status={record.status} />}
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

        <TextField type="date" max={todayIso()} {...field('workDate', f('workDate'))} />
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

        <TextField {...field('workerName', f('workerName'))} maxLength={LABOUR_LIMITS.workerName} autoComplete="off" />
        <TextField
          {...field('workerId', f('workerId'), { optional: true, hint: f('workerIdHint') })}
          inputClassName={tableStyles.mono}
          maxLength={LABOUR_LIMITS.workerId}
          autoComplete="off"
        />
        <SelectField
          {...field('workerRole', f('workerRole'))}
          placeholder={t('common.selectPlaceholder')}
          options={WORKER_ROLES.map((role) => ({ value: role, label: t(`labour.roles.${role}`) }))}
        />
        <SelectField
          {...field('attendance', f('attendance'))}
          options={ATTENDANCE_TYPES.map((a) => ({ value: a, label: t(`labour.attendance.${a}`) }))}
        />

        {working ? (
          <>
            <TextField type="time" {...field('startTime', f('startTime'))} />
            <TextField type="time" {...field('endTime', f('endTime'))} />
            <p className={`${styles.full} ${styles.hours}`} aria-live="polite">
              {f('hoursWorked')}: <strong>{hours === null ? t('common.none') : formatNumber(hours)}</strong>
            </p>
            <TextField
              type="number"
              inputMode="decimal"
              min={0}
              max={LABOUR_LIMITS.overtimeHours}
              step="0.5"
              {...field('overtimeHours', f('overtimeHours'), { optional: true })}
            />
          </>
        ) : (
          <p className={`${styles.full} ${styles.hours}`} role="note">
            {f('noHoursHint')}
          </p>
        )}

        <TextField
          className={working ? undefined : styles.full}
          {...field('task', f('task'), { optional: true, hint: f('taskHint') })}
          maxLength={LABOUR_LIMITS.task}
        />
        <TextAreaField
          className={styles.full}
          {...field('notes', f('notes'), { optional: true })}
          maxLength={LABOUR_LIMITS.notes}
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
