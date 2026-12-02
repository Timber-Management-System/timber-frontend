import styles from './StatusBadge.module.css';

export type BadgeTone = 'ok' | 'warn' | 'crit' | 'critSolid' | 'info' | 'neutral' | 'muted';

export function StatusBadge({ tone, children }: { tone: BadgeTone; children: string }) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}
