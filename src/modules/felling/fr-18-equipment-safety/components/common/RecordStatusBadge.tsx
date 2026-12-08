import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';

import { useFr18T } from '../../i18n/t';
import type { RecordStatus } from '../../types/workflow.types';

/** Tones follow docs/ux-guidelines.md section 4: waiting for approval = warn, inactive = neutral. */
const STATUS_TONE: Record<RecordStatus, BadgeTone> = {
  DRAFT: 'neutral',
  SUBMITTED: 'warn',
  APPROVED: 'ok',
  VOID: 'neutral',
};

/** Badge for the approval workflow status (equipment usage, labour records). */
export function RecordStatusBadge({ status }: { status: RecordStatus }) {
  const t = useFr18T();
  return <Badge tone={STATUS_TONE[status]}>{t(`workflow.statuses.${status}`)}</Badge>;
}
