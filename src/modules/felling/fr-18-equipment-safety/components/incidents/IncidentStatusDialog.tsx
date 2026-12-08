'use client';

/**
 * "Update status" popup: moves an incident one step along
 *   REPORTED → UNDER_INVESTIGATION → ACTION_REQUIRED / RESOLVED → CLOSED
 * Only the steps the user may take are offered (allowedIncidentTransitions). A note is always required,
 * so the status history explains every change. Closing needs approve (A) and is final.
 */
import { useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';

import { useFr18T } from '../../i18n/t';
import { allowedIncidentTransitions } from '../../permissions/fr18-permissions';
import { hasErrors, type FieldErrors } from '../../schemas/common';
import {
  INCIDENT_LIMITS,
  validateIncidentStatusChange,
  type IncidentStatusFormValues,
} from '../../schemas/safety-incident.schema';
import type { Fr18User } from '../../types/user.types';
import type { IncidentStatus, SafetyIncident } from '../../types/safety-incident.types';
import confirmStyles from '../common/ConfirmDialog.module.css';
import detailStyles from '../common/detail.module.css';
import { Dialog } from '../common/Dialog';

import { IncidentStatusBadge } from './badges';

interface Props {
  incident: SafetyIncident | null;
  user: Fr18User;
  onConfirm: (next: IncidentStatus, note: string) => Promise<unknown>;
  onClose: () => void;
}

export function IncidentStatusDialog({ incident, user, onConfirm, onClose }: Props) {
  const t = useFr18T();
  return (
    <Dialog
      open={incident !== null}
      onClose={onClose}
      size="sm"
      title={incident ? t('incidents.statusChange.title', { reference: incident.reference }) : ''}
    >
      {incident && <StatusForm incident={incident} user={user} onConfirm={onConfirm} onClose={onClose} />}
    </Dialog>
  );
}

function StatusForm({ incident, user, onConfirm, onClose }: Props & { incident: SafetyIncident }) {
  const t = useFr18T();
  const options = allowedIncidentTransitions(user, incident);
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

      <SelectField
        label={t('incidents.statusChange.next')}
        value={values.nextStatus}
        options={options.map((s) => ({ value: s, label: t(`incidents.statuses.${s}`) }))}
        onChange={(event) => setValues({ ...values, nextStatus: event.target.value as IncidentStatus })}
        error={errors.nextStatus && t(errors.nextStatus.key, errors.nextStatus.params)}
      />

      {values.nextStatus === 'CLOSED' && (
        <p className={detailStyles.closed} role="note">
          <Icon name="shield" size={16} />
          {t('incidents.statusChange.closeHint')}
        </p>
      )}

      <TextAreaField
        label={noteLabel}
        value={values.note}
        maxLength={INCIDENT_LIMITS.statusNote}
        onChange={(event) => setValues({ ...values, note: event.target.value })}
        error={errors.note && t(errors.note.key, errors.note.params)}
        autoFocus
      />

      {failed && <Callout tone="crit">{t('common.actionError')}</Callout>}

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
