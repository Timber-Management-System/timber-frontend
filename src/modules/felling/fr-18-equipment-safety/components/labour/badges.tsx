import { t } from '../../i18n/t';
import type { Attendance } from '../../types/labour-record.types';
import { StatusBadge, type BadgeTone } from '../common/StatusBadge';

const ATTENDANCE_TONE: Record<Attendance, BadgeTone> = {
  PRESENT: 'ok',
  HALF_DAY: 'info',
  ABSENT: 'crit',
  LEAVE: 'warn',
};

export function AttendanceBadge({ attendance }: { attendance: Attendance }) {
  return <StatusBadge tone={ATTENDANCE_TONE[attendance]}>{t(`labour.attendance.${attendance}`)}</StatusBadge>;
}
