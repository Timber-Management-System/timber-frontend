'use client';

import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { StatCard } from '@/shared/components/ui/StatCard';
import { useT, useLocale } from '@/web-requirements/wr-08-multi-language';

import type { AuditSummary } from '../types/auditLog';
import { formatNumber } from './formatDateTime';

import styles from './AuditSummaryCards.module.css';

const CARDS = [
  { key: 'events', icon: 'chart', tone: 'ok' },
  { key: 'users', icon: 'user', tone: 'warn' },
  { key: 'updates', icon: 'clipboard', tone: 'ok' },
  { key: 'approvals', icon: 'check', tone: 'warn' },
] as const satisfies readonly {
  key: keyof AuditSummary;
  icon: IconName;
  tone: 'ok' | 'warn';
}[];

interface AuditSummaryCardsProps {
  summary: AuditSummary | null;
  isLoading: boolean;
}

const STAT_CARD_TONE = {
  ok: 'success',
  warn: 'warning',
} as const;

export function AuditSummaryCards({
  summary,
  isLoading,
}: AuditSummaryCardsProps) {
  const t = useT();
  const locale = useLocale();

  const renderValue = (value: number | undefined) => {
    if (value !== undefined) return formatNumber(value, locale);
    return isLoading ? <span className={styles.skeleton} /> : '—';
  };

  return (
    <section
      className={`${styles.grid} ${isLoading && summary ? styles.refreshing : ''}`}
      aria-label={t('auditLog.overview')}
      aria-busy={isLoading}
    >
      {CARDS.map(({ key, icon, tone }) => (
        <StatCard
          key={key}
          title={t(`auditLog.cards.${key}`)}
          value={renderValue(summary?.[key])}
          icon={<Icon name={icon} size={18} />}
          tone={STAT_CARD_TONE[tone]}
        />
      ))}
    </section>
  );
}