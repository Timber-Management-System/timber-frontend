'use client';

/**
 * "View record" popup for equipment usage: every field, read-only, plus its history.
 * The footer always has Close; workflow actions appear only for users allowed by their session permissions.
 */
import { useFr18T } from '../../i18n/t';
import type { EquipmentUsage } from '../../types/equipment-usage.types';
import type { Fr18User } from '../../types/user.types';
import { formatDate, formatNumber } from '../../utils/time';
import { Details } from '../common/DetailList';
import { Dialog } from '../common/Dialog';
import { RecordStatusBadge } from '../common/RecordStatusBadge';
import { WorkflowFooter, WorkflowHistory, WorkflowNotices, type WorkflowAction } from '../common/WorkflowParts';

import { ConditionBadge } from './badges';

interface Props {
  record: EquipmentUsage | null;
  user: Fr18User;
  busyAction: WorkflowAction | null;
  /** The last action started from this popup failed. */
  actionFailed?: boolean;
  onAction: Parameters<typeof WorkflowFooter>[0]['onAction'];
  onClose: () => void;
}

export function EquipmentUsageDetailDialog({ record, user, busyAction, actionFailed, onAction, onClose }: Props) {
  const t = useFr18T();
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
          <WorkflowFooter record={record} user={user} busyAction={busyAction} onAction={onAction} onClose={onClose} />
        )
      }
    >
      {record && (
        <>
          <WorkflowNotices record={record} user={user} actionFailed={actionFailed} />
          <Details
            items={[
              { label: f('usageDate'), value: formatDate(record.usageDate) },
              { label: f('workOrderRef'), value: record.workOrderRef, mono: true },
              { label: f('site'), value: `${record.siteName} (${record.siteRef})` },
              { label: f('equipmentType'), value: t(`equipment.types.${record.equipmentType}`) },
              { label: f('equipmentCode'), value: record.equipmentCode, mono: true },
              { label: f('operatorName'), value: record.operatorName },
              { label: f('startTime'), value: record.startTime, mono: true },
              { label: f('endTime'), value: record.endTime, mono: true },
              { label: f('hoursUsed'), value: formatNumber(record.hoursUsed), mono: true },
              {
                label: f('fuelLitres'),
                value: record.fuelLitres === null ? '' : formatNumber(record.fuelLitres, 1),
                mono: true,
              },
              { label: f('condition'), value: <ConditionBadge condition={record.condition} /> },
              { label: f('notes'), value: record.notes, long: true },
            ]}
          />
          <WorkflowHistory record={record} />
        </>
      )}
    </Dialog>
  );
}
