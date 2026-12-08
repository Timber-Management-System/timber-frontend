'use client';

/** Labour records table. On phones (≤760px) each row becomes a card with labelled fields. */
import { DataTable, tableStyles as styles } from '@/shared/components/ui/DataTable';

import { useFr18T } from '../../i18n/t';
import { canEditRecord } from '../../permissions/fr18-permissions';
import type { LabourRecord } from '../../types/labour-record.types';
import type { Fr18Access } from '../../types/user.types';
import { formatDate, formatNumber } from '../../utils/time';
import { RecordStatusBadge } from '../common/RecordStatusBadge';
import { ReferenceCell, RowActions } from '../common/RowActions';

import { AttendanceBadge } from './badges';

interface Props {
  records: LabourRecord[];
  access: Fr18Access;
  onView: (record: LabourRecord) => void;
  onEdit: (record: LabourRecord) => void;
}

export function LabourRecordsTable({ records, access, onView, onEdit }: Props) {
  const t = useFr18T();
  const f = (key: string) => t(`labour.fields.${key}`);
  const none = t('common.none');

  return (
    <DataTable caption={t('page.tabs.labour')} minWidth={960}>
      <thead>
        <tr>
          <th scope="col">{f('reference')}</th>
          <th scope="col">{f('workDate')}</th>
          <th scope="col">{f('workerName')}</th>
          <th scope="col">{f('workOrderRef')}</th>
          <th scope="col">{f('attendance')}</th>
          <th scope="col" className={styles.num}>
            {f('hoursWorked')}
          </th>
          <th scope="col" className={styles.num}>
            {f('overtimeHours')}
          </th>
          <th scope="col">{f('status')}</th>
          <th scope="col">
            <span className="sr-only">{t('common.actions')}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {records.map((r) => (
          <tr key={r.id} className={r.status === 'SUBMITTED' ? styles.rowWarn : undefined}>
            <ReferenceCell reference={r.reference} onView={() => onView(r)} />
            <td data-label={f('workDate')}>{formatDate(r.workDate)}</td>
            <td data-label={f('workerName')}>
              <span>
                {r.workerName}
                <span className={styles.sub}>
                  {t(`labour.roles.${r.workerRole}`)}
                  {r.workerId && <span className={styles.mono}> · {r.workerId}</span>}
                </span>
              </span>
            </td>
            <td data-label={f('workOrderRef')}>
              <span>
                <span className={styles.mono}>{r.workOrderRef}</span>
                <span className={styles.sub}>{r.siteName}</span>
              </span>
            </td>
            <td data-label={f('attendance')}>
              <AttendanceBadge attendance={r.attendance} />
            </td>
            <td data-label={f('hoursWorked')} className={`${styles.num} ${styles.mono}`}>
              {r.hoursWorked ? formatNumber(r.hoursWorked) : none}
            </td>
            <td data-label={f('overtimeHours')} className={`${styles.num} ${styles.mono}`}>
              {r.overtimeHours ? formatNumber(r.overtimeHours) : none}
            </td>
            <td data-label={f('status')}>
              <RecordStatusBadge status={r.status} />
            </td>
            <RowActions
              reference={r.reference}
              canEdit={canEditRecord(access, r)}
              onView={() => onView(r)}
              onEdit={() => onEdit(r)}
            />
          </tr>
        ))}
      </tbody>
    </DataTable>
  );
}
