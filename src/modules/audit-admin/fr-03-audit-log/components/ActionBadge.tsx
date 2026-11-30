'use client';

import { useT } from '@/web-requirements/wr-08-multi-language';
import type { AuditAction } from '../types/auditLog';
import styles from './ActionBadge.module.css';

type Tone = 'ok' | 'warn' | 'crit' | 'neutral';

/** The label comes from i18n: auditLog.actions.<ACTION>. */
export const ACTION_BADGE: Record<AuditAction, { tone: Tone }> = {
  CREATE: { tone: 'ok' },
  UPDATE: { tone: 'warn' },
  DELETE: { tone: 'crit' },
  APPROVE: { tone: 'ok' },
  LOGIN: { tone: 'neutral' },
};

export function ActionBadge({ action }: { action: AuditAction }) {
  const t = useT();
  const { tone } = ACTION_BADGE[action];

  return <span className={`${styles.badge} ${styles[tone]}`}>{t(`auditLog.actions.${action}`)}</span>;
}
