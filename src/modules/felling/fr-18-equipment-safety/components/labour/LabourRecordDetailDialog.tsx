'use client';

/**
 * "View record" popup for labour records: every field, read-only, plus its history.
 * The footer always has Close; workflow actions appear only for roles allowed by proposal §12.
 */
import { t } from '../../i18n/t';
import type { LabourRecord } from '../../types/labour-record.types';
import type { Fr18Role } from '../../types/roles.types';
import { formatDate, formatNumber } from '../../utils/time';
import { DetailItem, DetailList } from '../common/DetailList';
import { Dialog } from '../common/Dialog';
import { RecordStatusBadge } from '../common/RecordStatusBadge';
import { WorkflowFooter, WorkflowHistory, WorkflowNotices, type WorkflowAction } from '../common/WorkflowParts';

import { AttendanceBadge } from './badges';

interface Props {
  record: LabourRecord | null;
  role: Fr18Role;
  busyAction: WorkflowAction | null;
  actionFailed?: boolean;
  onAction: Parameters<typeof WorkflowFooter>[0]['onAction'];
  onClose: () => void;
}

export function LabourRecordDetailDialog({ record, role, busyAction, actionFailed, onAction, onClose }: Props) {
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
          <WorkflowFooter record={record} role={role} busyAction={busyAction} onAction={onAction} onClose={onClose} />
        )
      }
    >
      {record && (
        <>
          <WorkflowNotices record={record} actionFailed={actionFailed} />
          <DetailList>
            <DetailItem label={f('workDate')} value={formatDate(record.workDate)} />
            <DetailItem label={f('workOrderRef')} value={record.workOrderRef} mono />
            <DetailItem label={f('site')} value={`${record.siteName} (${record.siteRef})`} wide />
            <DetailItem label={f('workerName')} value={record.workerName} />
            <DetailItem label={f('workerId')} value={record.workerId} mono />
            <DetailItem label={f('workerRole')} value={t(`labour.roles.${record.workerRole}`)} />
            <DetailItem label={f('attendance')}>
              <AttendanceBadge attendance={record.attendance} />
            </DetailItem>
            {working ? (
              <>
                <DetailItem label={f('startTime')} value={record.startTime} mono />
                <DetailItem label={f('endTime')} value={record.endTime} mono />
                <DetailItem label={f('hoursWorked')} value={formatNumber(record.hoursWorked)} mono />
                <DetailItem label={f('overtimeHours')} value={formatNumber(record.overtimeHours)} mono />
              </>
            ) : (
              <DetailItem label={f('hoursWorked')} value={f('noHoursHint')} wide />
            )}
            <DetailItem label={f('task')} value={record.task} wide />
            <DetailItem label={f('notes')} value={record.notes} wide />
          </DetailList>
          <WorkflowHistory record={record} />
        </>
      )}
    </Dialog>
  );
}
