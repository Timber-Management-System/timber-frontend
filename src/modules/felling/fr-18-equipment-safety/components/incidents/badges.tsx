import { t } from '../../i18n/t';
import type { IncidentSeverity, IncidentStatus } from '../../types/safety-incident.types';
import { StatusBadge, type BadgeTone } from '../common/StatusBadge';

const STATUS_TONE: Record<IncidentStatus, BadgeTone> = {
  REPORTED: 'warn',
  UNDER_INVESTIGATION: 'info',
  ACTION_REQUIRED: 'crit',
  RESOLVED: 'ok',
  CLOSED: 'neutral',
};

const SEVERITY_TONE: Record<IncidentSeverity, BadgeTone> = {
  LOW: 'info',
  MEDIUM: 'warn',
  HIGH: 'crit',
  CRITICAL: 'critSolid',
};

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  return <StatusBadge tone={STATUS_TONE[status]}>{t(`incidents.statuses.${status}`)}</StatusBadge>;
}

export function SeverityBadge({ severity }: { severity: IncidentSeverity }) {
  return <StatusBadge tone={SEVERITY_TONE[severity]}>{t(`incidents.severities.${severity}`)}</StatusBadge>;
}
