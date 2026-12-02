'use client';

/** Safety incidents table. On phones (≤760px) each row becomes a card with labelled fields. */
import { t } from '../../i18n/t';
import { canEditIncident } from '../../permissions/fr18-permissions';
import type { Fr18Role } from '../../types/roles.types';
import type { SafetyIncident } from '../../types/safety-incident.types';
import { formatDate } from '../../utils/time';
import { ReferenceCell, RowActions } from '../common/RowActions';
import styles from '../common/table.module.css';

import { IncidentStatusBadge, SeverityBadge } from './badges';

interface Props {
  incidents: SafetyIncident[];
  role: Fr18Role;
  onView: (incident: SafetyIncident) => void;
  onEdit: (incident: SafetyIncident) => void;
}

export function IncidentsTable({ incidents, role, onView, onEdit }: Props) {
  const f = (key: string) => t(`incidents.fields.${key}`);

  return (
    <div className={styles.wrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">{f('reference')}</th>
            <th scope="col">{f('incidentDate')}</th>
            <th scope="col">{f('incidentType')}</th>
            <th scope="col">{f('severity')}</th>
            <th scope="col">{f('site')}</th>
            <th scope="col" className={styles.num}>
              {f('injuredCount')}
            </th>
            <th scope="col">{f('status')}</th>
            <th scope="col">
              <span className={styles.srOnly}>{t('common.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((i) => (
            <tr key={i.id}>
              <ReferenceCell reference={i.reference} onView={() => onView(i)} />
              <td data-label={f('incidentDate')}>
                <span>
                  {formatDate(i.incidentDate)}
                  <span className={`${styles.sub} ${styles.mono}`}>{i.incidentTime}</span>
                </span>
              </td>
              <td data-label={f('incidentType')}>{t(`incidents.types.${i.incidentType}`)}</td>
              <td data-label={f('severity')}>
                <SeverityBadge severity={i.severity} />
              </td>
              <td data-label={f('site')}>
                <span>
                  {i.siteName}
                  <span className={styles.sub}>{i.location}</span>
                </span>
              </td>
              <td data-label={f('injuredCount')} className={`${styles.num} ${styles.mono}`}>
                {i.injuredCount}
              </td>
              <td data-label={f('status')}>
                <IncidentStatusBadge status={i.status} />
              </td>
              <RowActions
                reference={i.reference}
                canEdit={canEditIncident(role, i)}
                onView={() => onView(i)}
                onEdit={() => onEdit(i)}
              />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
