'use client';

/**
 * "View record" popup for equipment usage: every field, read-only, plus its history.
 * The footer always has Close; workflow actions appear only for roles allowed by proposal §12.
 */
import { t } from '../../i18n/t';
import type { EquipmentUsage } from '../../types/equipment-usage.types';
import type { Fr18Role } from '../../types/roles.types';
import { formatDate, formatNumber } from '../../utils/time';
import { DetailItem, DetailList } from '../common/DetailList';
import { Dialog } from '../common/Dialog';
import { RecordStatusBadge } from '../common/RecordStatusBadge';
import { WorkflowFooter, WorkflowHistory, WorkflowNotices, type WorkflowAction } from '../common/WorkflowParts';

import { ConditionBadge } from './badges';

interface Props {
  record: EquipmentUsage | null;
  role: Fr18Role;
  busyAction: WorkflowAction | null;
  /** The last action started from this popup failed. */
  actionFailed?: boolean;
  onAction: Parameters<typeof WorkflowFooter>[0]['onAction'];
  onClose: () => void;
}

export function EquipmentUsageDetailDialog({ record, role, busyAction, actionFailed, onAction, onClose }: Props) {
  const f = (key: string) => t(`equipment.fields.${key}`);

  return (
    <Dialog
      open={record !== null}
      onClose={onClose}
      title={record ? t('equipment.detailTitle', { reference: record.reference }) : ''}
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
            <DetailItem label={f('usageDate')} value={formatDate(record.usageDate)} />
            <DetailItem label={f('workOrderRef')} value={record.workOrderRef} mono />
            <DetailItem label={f('site')} value={`${record.siteName} (${record.siteRef})`} wide />
            <DetailItem label={f('equipmentType')} value={t(`equipment.types.${record.equipmentType}`)} />
            <DetailItem label={f('equipmentCode')} value={record.equipmentCode} mono />
            <DetailItem label={f('operatorName')} value={record.operatorName} wide />
            <DetailItem label={f('startTime')} value={record.startTime} mono />
            <DetailItem label={f('endTime')} value={record.endTime} mono />
            <DetailItem label={f('hoursUsed')} value={formatNumber(record.hoursUsed)} mono />
            <DetailItem
              label={f('fuelLitres')}
              value={record.fuelLitres === null ? '' : formatNumber(record.fuelLitres, 1)}
              mono
            />
            <DetailItem label={f('condition')}>
              <ConditionBadge condition={record.condition} />
            </DetailItem>
            <DetailItem label={f('notes')} value={record.notes} wide />
          </DetailList>
          <WorkflowHistory record={record} />
        </>
      )}
    </Dialog>
  );
}
