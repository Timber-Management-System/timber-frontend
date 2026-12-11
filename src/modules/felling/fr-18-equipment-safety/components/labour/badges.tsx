import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';

import { useFr18T } from '../../i18n/t';
import type { Attendance } from '../../types/labour-record.types';

const ATTENDANCE_TONE: Record<Attendance, BadgeTone> = {
  PRESENT: 'ok',
  HALF_DAY: 'neutral',
  ABSENT: 'crit',
  LEAVE: 'neutral',
};

export function AttendanceBadge({ attendance }: { attendance: Attendance }) {
  const t = useFr18T();
  return <Badge tone={ATTENDANCE_TONE[attendance]}>{t(`labour.attendance.${attendance}`)}</Badge>;
}
