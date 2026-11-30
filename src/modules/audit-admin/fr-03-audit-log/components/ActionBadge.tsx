import type { AuditAction } from '../types/auditLog';
import styles from './ActionBadge.module.css';

type Tone = 'ok' | 'warn' | 'crit' | 'neutral';

export const ACTION_BADGE: Record<AuditAction, { label: string; tone: Tone }> = {
  CREATE: { label: 'Create', tone: 'ok' },
  UPDATE: { label: 'Update', tone: 'warn' },
  DELETE: { label: 'Delete', tone: 'crit' },
  APPROVE: { label: 'Approve', tone: 'ok' },
  LOGIN: { label: 'Login', tone: 'neutral' },
};

export function ActionBadge({ action }: { action: AuditAction }) {
  const { label, tone } = ACTION_BADGE[action];

  return <span className={`${styles.badge} ${styles[tone]}`}>{label}</span>;
}