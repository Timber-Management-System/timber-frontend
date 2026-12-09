'use client';

import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language';
import { useLocale } from '@/web-requirements/wr-08-multi-language';
import type { AuditSummary } from '../types/auditLog';
import { formatNumber } from './formatDateTime';
import styles from './AuditSummaryCards.module.css';

const CARDS = [
  { key: 'events', icon: 'chart', tone: 'ok' },
  { key: 'users', icon: 'user', tone: 'warn' },
  { key: 'updates', icon: 'clipboard', tone: 'ok' },
  { key: 'approvals', icon: 'check', tone: 'warn' },
] as const satisfies readonly { key: keyof AuditSummary; icon: IconName; tone: 'ok' | 'warn' }[];

interface AuditSummaryCardsProps {
  summary: AuditSummary | null;
  isLoading: boolean;
}

export function AuditSummaryCards({ summary, isLoading }: AuditSummaryCardsProps) {
  const t = useT();
  const locale = useLocale();
  const renderValue = (value: number | undefined) => {
    if (value !== undefined) return formatNumber(value, locale);
    return isLoading ? <span className={styles.skeleton} /> : '-';
  };

  return (
    <section
      className={`${styles.grid} ${isLoading && summary ? styles.refreshing : ''}`}
      aria-label={t('auditLog.overview')}
      aria-busy={isLoading}
    >
      {CARDS.map(({ key, icon, tone }) => (
        <article key={key} className={styles.card}>
          <div className={styles.top}>
            <h2 className={styles.label}>{t(`auditLog.cards.${key}`)}</h2>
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
