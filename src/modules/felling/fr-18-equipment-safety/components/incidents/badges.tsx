import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';

import { useFr18T } from '../../i18n/t';
import type { IncidentSeverity, IncidentStatus } from '../../types/safety-incident.types';

/** Tones follow docs/ux-guidelines.md section 4 (investigation = warn, closed = neutral). */
const STATUS_TONE: Record<IncidentStatus, BadgeTone> = {
  REPORTED: 'warn',
  UNDER_INVESTIGATION: 'warn',
  ACTION_REQUIRED: 'crit',
  RESOLVED: 'ok',
  CLOSED: 'neutral',
};

const SEVERITY_TONE: Record<IncidentSeverity, BadgeTone> = {
  LOW: 'neutral',
  MEDIUM: 'warn',
  HIGH: 'crit',
  CRITICAL: 'crit',
};

export function IncidentStatusBadge({ status }: { status: IncidentStatus }) {
  const t = useFr18T();
  return <Badge tone={STATUS_TONE[status]}>{t(`incidents.statuses.${status}`)}</Badge>;
}

export function SeverityBadge({ severity }: { severity: IncidentSeverity }) {
  const t = useFr18T();
  return <Badge tone={SEVERITY_TONE[severity]}>{t(`incidents.severities.${severity}`)}</Badge>;
}
