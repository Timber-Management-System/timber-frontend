'use client';

import { StatTiles, type StatTile } from '@/shared/components/ui/StatTiles';
import type { IconName } from '@/shared/components/ui/Icon';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';
import type { AuditSummary } from '../types/auditLog';
import { formatNumber } from './formatDateTime';

const CARDS = [
  { key: 'events', icon: 'chart' },
  { key: 'users', icon: 'user' },
  { key: 'updates', icon: 'clipboard' },
  { key: 'approvals', icon: 'check' },
] as const satisfies readonly { key: keyof AuditSummary; icon: IconName }[];

interface AuditSummaryCardsProps {
  summary: AuditSummary | null;
  isLoading: boolean;
}

/** The audit log's summary numbers, in the shared StatTiles like every other list page. */
export function AuditSummaryCards({ summary, isLoading }: AuditSummaryCardsProps) {
  const t = useT();
  const locale = useLocale();
  const tiles: StatTile[] = CARDS.map(({ key, icon }) => ({
    id: key,
    icon,
    label: t(`auditLog.cards.${key}`),
    value: summary ? formatNumber(summary[key], locale) : isLoading ? '…' : '-',
  }));
  return (
    <div aria-busy={isLoading}>
      <StatTiles label={t('auditLog.overview')} tiles={tiles} />
    </div>
  );
}
