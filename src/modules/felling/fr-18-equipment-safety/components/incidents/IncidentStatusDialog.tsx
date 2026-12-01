'use client';

/**
 * "Update status" popup: moves an incident one step along
 *   REPORTED → UNDER_INVESTIGATION → ACTION_REQUIRED / RESOLVED → CLOSED
 * Only the steps the role may take are offered (allowedIncidentTransitions). A note is always required,
 * so the status history explains every change. Closing needs approve (A) and is final.
 */
import { useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import { t } from '../../i18n/t';
import { allowedIncidentTransitions } from '../../permissions/fr18-permissions';
import { hasErrors, type FieldErrors } from '../../schemas/common';
import {
  INCIDENT_LIMITS,
  validateIncidentStatusChange,
  type IncidentStatusFormValues,
} from '../../schemas/safety-incident.schema';
import type { Fr18Role } from '../../types/roles.types';
import type { IncidentStatus, SafetyIncident } from '../../types/safety-incident.types';
import confirmStyles from '../common/ConfirmDialog.module.css';
import detailStyles from '../common/detail.module.css';
import { Dialog } from '../common/Dialog';
import { describedBy, fieldStyles, FormField } from '../common/FormField';

import { IncidentStatusBadge } from './badges';

interface Props {
  incident: SafetyIncident | null;
  role: Fr18Role;
  onConfirm: (next: IncidentStatus, note: string) => Promise<unknown>;
  onClose: () => void;
}

export function IncidentStatusDialog({ incident, role, onConfirm, onClose }: Props) {
  return (
    <Dialog
      open={incident !== null}
      onClose={onClose}
      size="sm"
      title={incident ? t('incidents.statusChange.title', { reference: incident.reference }) : ''}
    >
      {incident && <StatusForm incident={incident} role={role} onConfirm={onConfirm} onClose={onClose} />}
    </Dialog>
  );
}

function StatusForm({ incident, role, onConfirm, onClose }: Props & { incident: SafetyIncident }) {
  const options = allowedIncidentTransitions(role, incident);
  const [values, setValues] = useState<IncidentStatusFormValues>({ nextStatus: options[0] ?? '', note: '' });
  const [errors, setErrors] = useState<FieldErrors<IncidentStatusFormValues>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const noteLabel = values.nextStatus
    ? t(`incidents.statusChange.noteLabel.${values.nextStatus}`)
    : t('incidents.statusChange.noteLabel.UNDER_INVESTIGATION');

  async function submit() {
    const found = validateIncidentStatusChange(values);
    setErrors(found);
    if (hasErrors(found) || !values.nextStatus) return;
    setBusy(true);
    setFailed(false);
    try {
      await onConfirm(values.nextStatus, values.note.trim());
      onClose();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      className={confirmStyles.form}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <p className={confirmStyles.text}>
        {t('incidents.statusChange.current')}: <IncidentStatusBadge status={incident.status} />
      </p>

      <FormField htmlFor="fr18-inc-next" label={t('incidents.statusChange.next')} error={errors.nextStatus}>
        <select
          id="fr18-inc-next"
          className={fieldStyles.control}
          value={values.nextStatus}
          onChange={(event) => setValues({ ...values, nextStatus: event.target.value as IncidentStatus })}
          aria-invalid={Boolean(errors.nextStatus)}
          aria-describedby={describedBy('fr18-inc-next', { error: Boolean(errors.nextStatus) })}
        >
          {options.map((s) => (
            <option key={s} value={s}>
              {t(`incidents.statuses.${s}`)}
            </option>
          ))}
        </select>
      </FormField>

      {values.nextStatus === 'CLOSED' && (
        <p className={detailStyles.closed} role="note">
          <Icon name="shield" size={16} />
          {t('incidents.statusChange.closeHint')}
        </p>
      )}

      <FormField htmlFor="fr18-inc-note" label={noteLabel} error={errors.note}>
        <textarea
          id="fr18-inc-note"
          className={fieldStyles.control}
          value={values.note}
          maxLength={INCIDENT_LIMITS.statusNote}
          onChange={(event) => setValues({ ...values, note: event.target.value })}
          aria-invalid={Boolean(errors.note)}
          aria-describedby={describedBy('fr18-inc-note', { error: Boolean(errors.note) })}
          autoFocus
        />
      </FormField>

      {failed && (
        <p role="alert" className={fieldStyles.error}>
          {t('common.actionError')}
        </p>
      )}

      <div className={confirmStyles.actions}>
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" loading={busy}>
          {t('common.update')}
        </Button>
      </div>
    </form>
  );
}
