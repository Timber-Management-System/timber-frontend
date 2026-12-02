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

import { t } from '../../i18n/t';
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
import { describedBy, fieldStyles, FormField } from '../common/FormField';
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

  const control = (name: keyof Values, hint = false) => ({
    id: fid(name),
    className: fieldStyles.control,
    value: values[name],
    onChange: set(name),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': describedBy(fid(name), { hint, error: Boolean(errors[name]) }),
  });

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
          <p className={`${styles.full} ${styles.notice}`} role="note">
            <strong>{t('workflow.returnNote')}:</strong> {record.returnNote}
          </p>
        )}

        <FormField htmlFor={fid('workDate')} label={f('workDate')} error={errors.workDate}>
          <input type="date" max={todayIso()} {...control('workDate')} />
        </FormField>

        <FormField htmlFor={fid('workOrderRef')} label={f('workOrderRef')} error={errors.workOrderRef}>
          <select {...control('workOrderRef')} className={`${fieldStyles.control} ${fieldStyles.mono}`}>
            <option value="">{t('common.selectPlaceholder')}</option>
            {workOrders.map((w) => (
              <option key={w.reference} value={w.reference}>
                {w.reference}
              </option>
            ))}
          </select>
        </FormField>

        <FormField htmlFor="fr18-lab-site" label={f('site')} className={styles.full}>
          <input
            id="fr18-lab-site"
            className={fieldStyles.control}
            value={site ? `${site.siteName} (${site.siteRef})` : ''}
            placeholder={t('common.none')}
            readOnly
          />
        </FormField>

        <FormField htmlFor={fid('workerName')} label={f('workerName')} error={errors.workerName}>
          <input {...control('workerName')} maxLength={LABOUR_LIMITS.workerName} autoComplete="off" />
        </FormField>

        <FormField
          htmlFor={fid('workerId')}
          label={f('workerId')}
          optional
          hint={f('workerIdHint')}
          error={errors.workerId}
        >
          <input
            {...control('workerId', true)}
            className={`${fieldStyles.control} ${fieldStyles.mono}`}
            maxLength={LABOUR_LIMITS.workerId}
            autoComplete="off"
          />
        </FormField>

        <FormField htmlFor={fid('workerRole')} label={f('workerRole')} error={errors.workerRole}>
          <select {...control('workerRole')}>
            <option value="">{t('common.selectPlaceholder')}</option>
            {WORKER_ROLES.map((role) => (
              <option key={role} value={role}>
                {t(`labour.roles.${role}`)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField htmlFor={fid('attendance')} label={f('attendance')} error={errors.attendance}>
          <select {...control('attendance')}>
            {ATTENDANCE_TYPES.map((a) => (
              <option key={a} value={a}>
                {t(`labour.attendance.${a}`)}
              </option>
            ))}
          </select>
        </FormField>

        {working ? (
          <>
            <FormField htmlFor={fid('startTime')} label={f('startTime')} error={errors.startTime}>
              <input type="time" {...control('startTime')} />
            </FormField>

            <FormField htmlFor={fid('endTime')} label={f('endTime')} error={errors.endTime}>
              <input type="time" {...control('endTime')} />
            </FormField>

            <p className={`${styles.full} ${styles.hours}`} aria-live="polite">
              {f('hoursWorked')}: <strong>{hours === null ? t('common.none') : formatNumber(hours)}</strong>
            </p>

            <FormField htmlFor={fid('overtimeHours')} label={f('overtimeHours')} optional error={errors.overtimeHours}>
              <input
                type="number"
                inputMode="decimal"
                min={0}
                max={LABOUR_LIMITS.overtimeHours}
                step="0.5"
                {...control('overtimeHours')}
              />
            </FormField>
          </>
        ) : (
          <p className={`${styles.full} ${styles.hours}`} role="note">
            {f('noHoursHint')}
          </p>
        )}

        <FormField
          htmlFor={fid('task')}
          label={f('task')}
          optional
          hint={f('taskHint')}
          error={errors.task}
          className={working ? undefined : styles.full}
        >
          <input {...control('task', true)} maxLength={LABOUR_LIMITS.task} />
        </FormField>

        <FormField htmlFor={fid('notes')} label={f('notes')} optional error={errors.notes} className={styles.full}>
          <textarea {...control('notes')} maxLength={LABOUR_LIMITS.notes} />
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
