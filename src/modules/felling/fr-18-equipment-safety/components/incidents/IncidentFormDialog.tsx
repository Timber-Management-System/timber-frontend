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
import { Callout } from '@/shared/components/ui/Callout';
import { tableStyles } from '@/shared/components/ui/DataTable';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';

import { useFr18T } from '../../i18n/t';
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
import { fieldBinder, workOrderOptions } from '../common/FormField';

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
  const t = useFr18T();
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

  const field = fieldBinder({ t, values, errors, set, fid });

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

        <TextField type="date" max={todayIso()} {...field('incidentDate', f('incidentDate'))} />
        <TextField type="time" {...field('incidentTime', f('incidentTime'))} />
        <SelectField
          {...field('workOrderRef', f('workOrderRef'))}
          placeholder={t('common.selectPlaceholder')}
          options={workOrderOptions(workOrders)}
        />
        <TextField
          label={f('site')}
          value={site ? `${site.siteName} (${site.siteRef})` : ''}
          placeholder={t('common.none')}
          readOnly
        />
        <TextField
          className={styles.full}
          {...field('location', f('location'), { hint: f('locationHint') })}
          maxLength={INCIDENT_LIMITS.location}
        />
        <SelectField
          {...field('incidentType', f('incidentType'))}
          placeholder={t('common.selectPlaceholder')}
          options={INCIDENT_TYPES.map((type) => ({ value: type, label: t(`incidents.types.${type}`) }))}
        />
        <SelectField
          {...field('severity', f('severity'))}
          placeholder={t('common.selectPlaceholder')}
          options={INCIDENT_SEVERITIES.map((v) => ({ value: v, label: t(`incidents.severities.${v}`) }))}
        />
        <TextAreaField
          className={styles.full}
          {...field('description', f('description'), { hint: f('descriptionHint') })}
          maxLength={INCIDENT_LIMITS.description}
          rows={4}
        />

        <h3 className={styles.sectionTitle}>{t('incidents.sections.who')}</h3>

        <TextField
          className={styles.full}
          {...field('peopleInvolved', f('peopleInvolved'), { optional: !isInjury, hint: f('peopleInvolvedHint') })}
          maxLength={INCIDENT_LIMITS.peopleInvolved}
        />
        <TextField
          type="number"
          inputMode="numeric"
          min={isInjury ? 1 : 0}
          max={INCIDENT_LIMITS.injuredCount}
          step="1"
          {...field('injuredCount', f('injuredCount'))}
        />
        <TextField
          {...field('equipmentInvolved', f('equipmentInvolved'), {
            optional: !needsEquipment,
            hint: f('equipmentInvolvedHint'),
          })}
          inputClassName={tableStyles.mono}
          maxLength={INCIDENT_LIMITS.equipmentInvolved}
          autoComplete="off"
        />

        <h3 className={styles.sectionTitle}>{t('incidents.sections.response')}</h3>

        <TextAreaField
          className={styles.full}
          {...field('immediateAction', f('immediateAction'))}
          maxLength={INCIDENT_LIMITS.immediateAction}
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
