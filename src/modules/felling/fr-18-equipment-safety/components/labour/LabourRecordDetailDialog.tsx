'use client';

/**
 * "View record" popup for labour records: every field, read-only, plus its history.
 * The footer always has Close; workflow actions appear only for users allowed by their session permissions.
 */
import { useFr18T } from '../../i18n/t';
import type { LabourRecord } from '../../types/labour-record.types';
import type { Fr18User } from '../../types/user.types';
import { formatDate, formatNumber } from '../../utils/time';
import { Details } from '../common/DetailList';
import { Dialog } from '../common/Dialog';
import { RecordStatusBadge } from '../common/RecordStatusBadge';
import { WorkflowFooter, WorkflowHistory, WorkflowNotices, type WorkflowAction } from '../common/WorkflowParts';

import { AttendanceBadge } from './badges';

interface Props {
  record: LabourRecord | null;
  user: Fr18User;
  busyAction: WorkflowAction | null;
  actionFailed?: boolean;
  onAction: Parameters<typeof WorkflowFooter>[0]['onAction'];
  onClose: () => void;
}

export function LabourRecordDetailDialog({ record, user, busyAction, actionFailed, onAction, onClose }: Props) {
  const t = useFr18T();
  const f = (key: string) => t(`labour.fields.${key}`);
  const working = record?.attendance === 'PRESENT' || record?.attendance === 'HALF_DAY';

  return (
    <Dialog
      open={record !== null}
      onClose={onClose}
      title={record ? t('labour.detailTitle', { reference: record.reference }) : ''}
      meta={record && <RecordStatusBadge status={record.status} />}
      busy={busyAction !== null}
      footer={
        record && (
          <WorkflowFooter record={record} user={user} busyAction={busyAction} onAction={onAction} onClose={onClose} />
        )
      }
    >
      {record && (
        <>
          <WorkflowNotices record={record} user={user} actionFailed={actionFailed} />
          <Details
            items={[
              { label: f('workDate'), value: formatDate(record.workDate) },
              { label: f('workOrderRef'), value: record.workOrderRef, mono: true },
              { label: f('site'), value: `${record.siteName} (${record.siteRef})` },
              { label: f('workerName'), value: record.workerName },
              { label: f('workerId'), value: record.workerId, mono: true },
              { label: f('workerRole'), value: t(`labour.roles.${record.workerRole}`) },
              { label: f('attendance'), value: <AttendanceBadge attendance={record.attendance} /> },
              { label: f('startTime'), value: record.startTime, mono: true, hidden: !working },
              { label: f('endTime'), value: record.endTime, mono: true, hidden: !working },
              {
                label: f('hoursWorked'),
                value: working ? formatNumber(record.hoursWorked) : f('noHoursHint'),
                mono: working,
              },
              { label: f('overtimeHours'), value: formatNumber(record.overtimeHours), mono: true, hidden: !working },
              { label: f('task'), value: record.task, long: true },
              { label: f('notes'), value: record.notes, long: true },
            ]}
          />
          <WorkflowHistory record={record} />
        </>
      )}
    </Dialog>
  );
}
