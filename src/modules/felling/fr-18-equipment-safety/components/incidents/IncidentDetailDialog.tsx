'use client';

/**
 * "View incident" popup: every field read-only, the investigation outcome, and the status timeline.
 * Footer: Close for everyone; Edit and Update status only for roles allowed by proposal §12.
 */
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import { t } from '../../i18n/t';
import { allowedIncidentTransitions, canEditIncident } from '../../permissions/fr18-permissions';
import type { Fr18Role } from '../../types/roles.types';
import type { SafetyIncident } from '../../types/safety-incident.types';
import { formatDate, formatDateTime } from '../../utils/time';
import styles from '../common/detail.module.css';
import { DetailItem, DetailList, DetailSection } from '../common/DetailList';
import { Dialog } from '../common/Dialog';

import { IncidentStatusBadge, SeverityBadge } from './badges';

interface Props {
  incident: SafetyIncident | null;
  role: Fr18Role;
  onEdit: (incident: SafetyIncident) => void;
  onChangeStatus: (incident: SafetyIncident) => void;
  onClose: () => void;
}

export function IncidentDetailDialog({ incident, role, onEdit, onChangeStatus, onClose }: Props) {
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
            {canEditIncident(role, incident) && (
              <Button variant="secondary" onClick={() => onEdit(incident)}>
                {t('common.edit')}
              </Button>
            )}
            {allowedIncidentTransitions(role, incident).length > 0 && (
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
          {incident.status === 'CLOSED' && (
            <p className={styles.closed}>
              <Icon name="shield" size={16} />
              {t('incidents.lockedClosed')}
            </p>
          )}

          <DetailSection title={t('incidents.sections.what')}>
            <DetailList>
              <DetailItem label={f('incidentDate')} value={formatDate(incident.incidentDate)} />
              <DetailItem label={f('incidentTime')} value={incident.incidentTime} mono />
              <DetailItem label={f('workOrderRef')} value={incident.workOrderRef} mono />
              <DetailItem label={f('site')} value={`${incident.siteName} (${incident.siteRef})`} />
              <DetailItem label={f('location')} value={incident.location} wide />
              <DetailItem label={f('incidentType')} value={t(`incidents.types.${incident.incidentType}`)} />
              <DetailItem label={f('severity')}>
                <SeverityBadge severity={incident.severity} />
              </DetailItem>
              <DetailItem label={f('description')} value={incident.description} wide />
            </DetailList>
          </DetailSection>

          <DetailSection title={t('incidents.sections.who')}>
            <DetailList>
              <DetailItem label={f('peopleInvolved')} value={incident.peopleInvolved} wide />
              <DetailItem label={f('injuredCount')} value={String(incident.injuredCount)} mono />
              <DetailItem label={f('equipmentInvolved')} value={incident.equipmentInvolved} mono />
            </DetailList>
          </DetailSection>

          <DetailSection title={t('incidents.sections.response')}>
            <DetailList>
              <DetailItem label={f('immediateAction')} value={incident.immediateAction} wide />
              {incident.correctiveAction && (
                <DetailItem label={f('correctiveAction')} value={incident.correctiveAction} wide />
              )}
              {incident.resolution && <DetailItem label={f('resolution')} value={incident.resolution} wide />}
              <DetailItem label={f('reportedBy')} value={incident.reportedBy} wide />
            </DetailList>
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
