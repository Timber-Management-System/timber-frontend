import { t } from '../../i18n/t';
import type { RecordStatus } from '../../types/workflow.types';

import { StatusBadge, type BadgeTone } from './StatusBadge';

const STATUS_TONE: Record<RecordStatus, BadgeTone> = {
  DRAFT: 'info',
  SUBMITTED: 'warn',
  APPROVED: 'ok',
  VOID: 'muted',
};

/** Badge for the approval workflow status (equipment usage, labour records). */
export function RecordStatusBadge({ status }: { status: RecordStatus }) {
  return <StatusBadge tone={STATUS_TONE[status]}>{t(`workflow.statuses.${status}`)}</StatusBadge>;
}
