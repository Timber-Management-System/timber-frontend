import { Icon, type IconName } from '@/shared/components/ui/Icon';

import type { StockStats } from '../types';
import { formatQuantity, formatVolume } from '../utils/stock-helpers';

import styles from '../styles/stock-overview.module.css';

interface Card {
  id: string;
  title: string;
  value: string;
  note: string;
  icon: IconName;
  tone: string;
}

/** The four summary cards. Values come from calculateStats(), i.e. from the (mock) records. */
export function StockSummaryStats({ stats }: { stats: StockStats }) {
  const cards: Card[] = [
    {
      id: 'raw',
      title: 'Raw Logs',
      value: formatQuantity(stats.rawLogCount),
      note: `${formatVolume(stats.rawLogVolume)} total volume`,
      icon: 'tree',
      tone: styles.toneWood,
    },
    {
      id: 'wip',
      title: 'Work-in-Progress',
      value: formatQuantity(stats.wipBatchCount),
      note: `${formatVolume(stats.wipVolume)} across active batches`,
      icon: 'factory',
      tone: styles.toneAmber,
    },
    {
      id: 'finished',
      title: 'Finished Timber',
      value: formatVolume(stats.finishedVolume),
      note: `${formatQuantity(stats.finishedItemCount)} items available`,
      icon: 'box',
      tone: styles.toneGreen,
    },
    {
      id: 'reserved',
      title: 'Reserved Stock',
      value: formatVolume(stats.reservedVolume),
      note: `${formatQuantity(stats.reservedRecordCount)} items or batches reserved`,
      icon: 'shield',
      tone: styles.toneBrown,
    },
  ];

  return (
    <ul className={styles.stats} aria-label="Stock summary">
      {cards.map((card) => (
        <li key={card.id} className={`${styles.statCard} ${card.tone}`}>
          <div className={styles.statHead}>
            <span className={styles.statTitle}>{card.title}</span>
            <span className={styles.statIcon}>
              <Icon name={card.icon} size={18} />
            </span>
          </div>
          <p className={styles.statValue}>{card.value}</p>
          <p className={styles.statNote}>{card.note}</p>
        </li>
      ))}
    </ul>
  );
}
