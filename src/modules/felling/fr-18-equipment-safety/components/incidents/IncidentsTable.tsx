'use client';

/** Safety incidents table. On phones (≤760px) each row becomes a card with labelled fields. */
import { DataTable, tableStyles as styles } from '@/shared/components/ui/DataTable';

import { useFr18T } from '../../i18n/t';
import { canEditIncident } from '../../permissions/fr18-permissions';
import type { Fr18Access } from '../../types/user.types';
import type { SafetyIncident } from '../../types/safety-incident.types';
import { formatDate } from '../../utils/time';
import { ReferenceCell, RowActions } from '../common/RowActions';

import { IncidentStatusBadge, SeverityBadge } from './badges';

interface Props {
  incidents: SafetyIncident[];
  access: Fr18Access;
  onView: (incident: SafetyIncident) => void;
  onEdit: (incident: SafetyIncident) => void;
}

export function IncidentsTable({ incidents, access, onView, onEdit }: Props) {
  const t = useFr18T();
  const f = (key: string) => t(`incidents.fields.${key}`);

  return (
    <DataTable caption={t('page.tabs.incidents')} minWidth={960}>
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
            <span className="sr-only">{t('common.actions')}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {incidents.map((i) => (
          <tr
            key={i.id}
            className={
              i.status === 'ACTION_REQUIRED' ? styles.rowCrit : i.status === 'REPORTED' ? styles.rowWarn : undefined
            }
          >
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
              canEdit={canEditIncident(access, i)}
              onView={() => onView(i)}
              onEdit={() => onEdit(i)}
            />
          </tr>
        ))}
      </tbody>
    </DataTable>
  );
}
