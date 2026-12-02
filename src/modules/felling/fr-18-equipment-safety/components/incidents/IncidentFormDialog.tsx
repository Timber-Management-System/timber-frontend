'use client';

/**
 * "Report safety incident" and "Edit incident" popups (Field supervisor: C and U in proposal §12).
 *   New  → Cancel / Save    (status REPORTED)
 *   Edit → Cancel / Update  (status kept; only while REPORTED or UNDER_INVESTIGATION)
 * Grouped into What happened / People and equipment / Response so it stays short on a phone (S-04.12).
 * The parent remounts this component (key) on every open, so the form always starts fresh.
 */
import { useState, type ChangeEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';

import { t } from '../../i18n/t';
import { hasErrors, type FieldErrors } from '../../schemas/common';
import {
  emptySafetyIncidentForm,
  formToSafetyIncidentInput,
  INCIDENT_LIMITS,
  safetyIncidentToForm,
  validateSafetyIncident,
  type SafetyIncidentFormValues,
} from '../../schemas/safety-incident.schema';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_TYPES,
  type SafetyIncident,
  type SafetyIncidentInput,
} from '../../types/safety-incident.types';
import type { WorkOrderOption } from '../../types/workflow.types';
import { todayIso } from '../../utils/time';
import { Dialog } from '../common/Dialog';
import styles from '../common/form-layout.module.css';
import { describedBy, fieldStyles, FormField } from '../common/FormField';

import { IncidentStatusBadge } from './badges';

interface Props {
  open: boolean;
  /** null = new report. */
  incident: SafetyIncident | null;
  workOrders: WorkOrderOption[];
  onSave: (input: SafetyIncidentInput) => Promise<unknown>;
  onClose: () => void;
}

type Values = SafetyIncidentFormValues;
const FORM_ID = 'fr18-incident-form';
const fid = (name: keyof Values) => `fr18-inc-${name}`;

export function IncidentFormDialog({ open, incident, workOrders, onSave, onClose }: Props) {
  const [values, setValues] = useState<Values>(() =>
    incident ? safetyIncidentToForm(incident) : emptySafetyIncidentForm(),
  );
  const [errors, setErrors] = useState<FieldErrors<Values>>({});
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const site = workOrders.find((w) => w.reference === values.workOrderRef);
  const isInjury = values.incidentType === 'INJURY';
  const needsEquipment = values.incidentType === 'EQUIPMENT_DAMAGE';
  const f = (key: string) => t(`incidents.fields.${key}`);

  function set(name: keyof Values) {
    return (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const next = { ...values, [name]: event.target.value };
      setValues(next);
      if (attempted) setErrors(validateSafetyIncident(next));
    };
  }

  async function save() {
    setAttempted(true);
    const found = validateSafetyIncident(values);
    setErrors(found);
    if (hasErrors(found)) {
      const first = Object.keys(found)[0] as keyof Values;
      document.getElementById(fid(first))?.focus();
      return;
    }
    setSaving(true);
    setFailed(false);
    try {
      await onSave(formToSafetyIncidentInput(values));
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
      title={incident ? t('incidents.editTitle', { reference: incident.reference }) : t('incidents.newTitle')}
      meta={incident && <IncidentStatusBadge status={incident.status} />}
      busy={saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form={FORM_ID} loading={saving}>
            {incident ? t('common.update') : t('common.save')}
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
        <h3 className={styles.sectionTitle}>{t('incidents.sections.what')}</h3>

        <FormField htmlFor={fid('incidentDate')} label={f('incidentDate')} error={errors.incidentDate}>
          <input type="date" max={todayIso()} {...control('incidentDate')} />
        </FormField>

        <FormField htmlFor={fid('incidentTime')} label={f('incidentTime')} error={errors.incidentTime}>
          <input type="time" {...control('incidentTime')} />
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

        <FormField htmlFor="fr18-inc-site" label={f('site')}>
          <input
            id="fr18-inc-site"
            className={fieldStyles.control}
            value={site ? `${site.siteName} (${site.siteRef})` : ''}
            placeholder={t('common.none')}
            readOnly
          />
        </FormField>

        <FormField
          htmlFor={fid('location')}
          label={f('location')}
          hint={f('locationHint')}
          error={errors.location}
          className={styles.full}
        >
          <input {...control('location', true)} maxLength={INCIDENT_LIMITS.location} />
        </FormField>

        <FormField htmlFor={fid('incidentType')} label={f('incidentType')} error={errors.incidentType}>
          <select {...control('incidentType')}>
            <option value="">{t('common.selectPlaceholder')}</option>
            {INCIDENT_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`incidents.types.${type}`)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField htmlFor={fid('severity')} label={f('severity')} error={errors.severity}>
          <select {...control('severity')}>
            <option value="">{t('common.selectPlaceholder')}</option>
            {INCIDENT_SEVERITIES.map((s) => (
              <option key={s} value={s}>
                {t(`incidents.severities.${s}`)}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          htmlFor={fid('description')}
          label={f('description')}
          hint={f('descriptionHint')}
          error={errors.description}
          className={styles.full}
        >
          <textarea {...control('description', true)} maxLength={INCIDENT_LIMITS.description} rows={4} />
        </FormField>

        <h3 className={styles.sectionTitle}>{t('incidents.sections.who')}</h3>

        <FormField
          htmlFor={fid('peopleInvolved')}
          label={f('peopleInvolved')}
          optional={!isInjury}
          hint={f('peopleInvolvedHint')}
          error={errors.peopleInvolved}
          className={styles.full}
        >
          <input {...control('peopleInvolved', true)} maxLength={INCIDENT_LIMITS.peopleInvolved} />
        </FormField>

        <FormField htmlFor={fid('injuredCount')} label={f('injuredCount')} error={errors.injuredCount}>
          <input
            type="number"
            inputMode="numeric"
            min={isInjury ? 1 : 0}
            max={INCIDENT_LIMITS.injuredCount}
            step="1"
            {...control('injuredCount')}
          />
        </FormField>

        <FormField
          htmlFor={fid('equipmentInvolved')}
          label={f('equipmentInvolved')}
          optional={!needsEquipment}
          hint={f('equipmentInvolvedHint')}
          error={errors.equipmentInvolved}
        >
          <input
            {...control('equipmentInvolved', true)}
            className={`${fieldStyles.control} ${fieldStyles.mono}`}
            maxLength={INCIDENT_LIMITS.equipmentInvolved}
            autoComplete="off"
          />
        </FormField>

        <h3 className={styles.sectionTitle}>{t('incidents.sections.response')}</h3>

        <FormField
          htmlFor={fid('immediateAction')}
          label={f('immediateAction')}
          error={errors.immediateAction}
          className={styles.full}
        >
          <textarea {...control('immediateAction')} maxLength={INCIDENT_LIMITS.immediateAction} />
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
