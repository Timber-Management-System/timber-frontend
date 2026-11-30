import { Icon, type IconName } from '@/shared/components/ui/Icon';
import type { AuditSummary } from '../types/auditLog';
import styles from './AuditSummaryCards.module.css';

const CARDS = [
  { key: 'events', label: 'Events', icon: 'chart', tone: 'ok' },
  { key: 'users', label: 'Active users', icon: 'user', tone: 'warn' },
  { key: 'updates', label: 'Updates', icon: 'clipboard', tone: 'ok' },
  { key: 'approvals', label: 'Approvals', icon: 'check', tone: 'warn' },
] as const satisfies readonly { key: keyof AuditSummary; label: string; icon: IconName; tone: 'ok' | 'warn' }[];

interface AuditSummaryCardsProps {
  summary: AuditSummary | null;
  isLoading: boolean;
}

export function AuditSummaryCards({ summary, isLoading }: AuditSummaryCardsProps) {
  const renderValue = (value: number | undefined) => {
    if (value !== undefined) return value.toLocaleString('en-GB');
    return isLoading ? <span className={styles.skeleton} /> : '—';
  };

  return (
    <section
      className={`${styles.grid} ${isLoading && summary ? styles.refreshing : ''}`}
      aria-label="Audit overview"
      aria-busy={isLoading}
    >
      {CARDS.map(({ key, label, icon, tone }) => (
        <article key={key} className={styles.card}>
          <div className={styles.top}>
            <h2 className={styles.label}>{label}</h2>
            <span className={`${styles.chip} ${styles[tone]}`} aria-hidden="true">
              <Icon name={icon} size={18} />
            </span>
          </div>
          <p className={styles.value}>{renderValue(summary?.[key])}</p>
        </article>
      ))}
    </section>
  );
}