'use client';

/**
 * "View incident" popup: every field read-only, the investigation outcome, and the status timeline.
 * Footer: Close for everyone; Edit and Update status only for users allowed by their session permissions.
 */
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import { useFr18T } from '../../i18n/t';
import { allowedIncidentTransitions, canEditIncident, isOwnIncidentToClose } from '../../permissions/fr18-permissions';
import type { Fr18User } from '../../types/user.types';
import type { SafetyIncident } from '../../types/safety-incident.types';
import { formatDate, formatDateTime } from '../../utils/time';
import styles from '../common/detail.module.css';
import { Details, DetailSection } from '../common/DetailList';
import { Dialog } from '../common/Dialog';

import { IncidentStatusBadge, SeverityBadge } from './badges';

interface Props {
  incident: SafetyIncident | null;
  user: Fr18User;
  onEdit: (incident: SafetyIncident) => void;
  onChangeStatus: (incident: SafetyIncident) => void;
  onClose: () => void;
}

export function IncidentDetailDialog({ incident, user, onEdit, onChangeStatus, onClose }: Props) {
  const t = useFr18T();
  const f = (key: string) => t(`incidents.fields.${key}`);

  return (
    <Dialog
      open={incident !== null}
      onClose={onClose}
      title={incident ? t('incidents.detailTitle', { reference: incident.reference }) : ''}
      meta={
        incident && (
          <>
            <IncidentStatusBadge status={incident.status} />
            <SeverityBadge severity={incident.severity} />
          </>
        )
      }
      footer={
        incident && (
          <>
            <Button variant="secondary" onClick={onClose}>
              {t('common.close')}
            </Button>
            {canEditIncident(user.access, incident) && (
              <Button variant="secondary" onClick={() => onEdit(incident)}>
                {t('common.edit')}
              </Button>
            )}
            {allowedIncidentTransitions(user, incident).length > 0 && (
              <Button leftIcon={<Icon name="shield" />} onClick={() => onChangeStatus(incident)}>
                {t('incidents.statusChange.button')}
              </Button>
            )}
          </>
        )
      }
    >
      {incident && (
        <>
          {isOwnIncidentToClose(user, incident) && (
            <p className={styles.returned} role="note">
              {t('incidents.selfClose')}
            </p>
          )}
          {incident.status === 'CLOSED' && (
            <p className={styles.closed}>
              <Icon name="shield" size={16} />
              {t('incidents.lockedClosed')}
            </p>
          )}

          <DetailSection title={t('incidents.sections.what')}>
            <Details
              items={[
                { label: f('incidentDate'), value: formatDate(incident.incidentDate) },
                { label: f('incidentTime'), value: incident.incidentTime, mono: true },
                { label: f('workOrderRef'), value: incident.workOrderRef, mono: true },
                { label: f('site'), value: `${incident.siteName} (${incident.siteRef})` },
                { label: f('location'), value: incident.location },
                { label: f('incidentType'), value: t(`incidents.types.${incident.incidentType}`) },
                { label: f('severity'), value: <SeverityBadge severity={incident.severity} /> },
                { label: f('description'), value: incident.description, long: true },
              ]}
            />
          </DetailSection>

          <DetailSection title={t('incidents.sections.who')}>
            <Details
              items={[
                { label: f('injuredCount'), value: String(incident.injuredCount), mono: true },
                { label: f('equipmentInvolved'), value: incident.equipmentInvolved, mono: true },
                { label: f('peopleInvolved'), value: incident.peopleInvolved, long: true },
              ]}
            />
          </DetailSection>

          <DetailSection title={t('incidents.sections.response')}>
            <Details
              items={[
                { label: f('reportedBy'), value: incident.reportedBy },
                { label: f('immediateAction'), value: incident.immediateAction, long: true },
                {
                  label: f('correctiveAction'),
                  value: incident.correctiveAction,
                  long: true,
                  hidden: !incident.correctiveAction,
                },
                { label: f('resolution'), value: incident.resolution, long: true, hidden: !incident.resolution },
              ]}
            />
          </DetailSection>

          <h3 className={styles.historyTitle}>{t('incidents.history')}</h3>
          <ol className={styles.timeline}>
            {incident.history.map((entry, index) => (
              <li key={`${entry.status}-${index}`}>
                <IncidentStatusBadge status={entry.status} />
                <span className={styles.timelineMeta}>
                  {entry.by} · {formatDateTime(entry.at)}
                </span>
                {entry.note && <p className={styles.timelineNote}>{entry.note}</p>}
              </li>
            ))}
          </ol>
        </>
      )}
    </Dialog>
  );
}
