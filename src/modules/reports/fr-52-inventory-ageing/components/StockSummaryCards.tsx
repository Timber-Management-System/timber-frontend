'use client';

import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { StatCard, type StatCardTone } from '@/shared/components/ui/StatCard'; 
import type { InventorySummary } from '../types';
import styles from './StockSummaryCards.module.css';

interface StockSummaryCardsProps {
  summary: InventorySummary | null;
  isLoading?: boolean;
}

interface Card {
  id: string;
  label: string;
  value: ReactNode;
  subtitle: string;
  icon: IconName;
  tone: StatCardTone;
}

export function StockSummaryCards({
  summary,
  isLoading = false,
}: StockSummaryCardsProps) {
  const placeholder = isLoading ? '…' : '—';

  const cards: Card[] = [
    {
      id: 'raw-logs',
      label: 'Raw logs',
      value: summary ? summary.rawLogsCount : placeholder,
      subtitle: 'Arrival logs in yard',
      icon: 'box',
      tone: 'neutral',
    },
    {
      id: 'wip',
      label: 'In processing',
      value: summary ? summary.wipCount : placeholder,
      subtitle: 'At sawmills and bays',
      icon: 'calendar',
      tone: 'info',
    },
    {
      id: 'finished',
      label: 'Finished timber',
      value: summary ? `${summary.finishedVolumeM3} m³` : placeholder,
      subtitle: 'Seasoned & graded racks',
      icon: 'check',
      tone: 'success',
    },
    {
      id: 'reserved',
      label: 'Reserved',
      value: summary ? `${summary.reservedVolumeM3} m³` : placeholder,
      subtitle: 'Allocated to orders',
      icon: 'shield',
      tone: 'warning',
    },
  ];

  return (
    <section
      className={styles.grid}
      aria-label="Stock overview"
      aria-busy={isLoading}
    >
      {cards.map((card) => (
        <StatCard
          key={card.id}
          title={card.label}
          value={card.value}
          subtitle={card.subtitle}
          icon={<Icon name={card.icon} size={18} />}
          tone={card.tone}
        />
      ))}
    </section>
  );
}