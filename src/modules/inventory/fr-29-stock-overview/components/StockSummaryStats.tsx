import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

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
  const t = useT();
  const cards: Card[] = [
    {
      id: 'raw',
      title: t('stockOverview.stats.rawLogs'),
      value: formatQuantity(stats.rawLogCount),
      note: t('stockOverview.stats.rawLogsNote', { volume: formatVolume(stats.rawLogVolume) }),
      icon: 'tree',
      tone: styles.toneWood,
    },
    {
      id: 'wip',
      title: t('stockOverview.stats.wip'),
      value: formatQuantity(stats.wipBatchCount),
      note: t('stockOverview.stats.wipNote', { volume: formatVolume(stats.wipVolume) }),
      icon: 'factory',
      tone: styles.toneAmber,
    },
    {
      id: 'finished',
      title: t('stockOverview.stats.finished'),
      value: formatVolume(stats.finishedVolume),
      note: t('stockOverview.stats.finishedNote', { count: formatQuantity(stats.finishedItemCount) }),
      icon: 'box',
      tone: styles.toneGreen,
    },
    {
      id: 'reserved',
      title: t('stockOverview.stats.reserved'),
      value: formatVolume(stats.reservedVolume),
      note: t('stockOverview.stats.reservedNote', { count: formatQuantity(stats.reservedRecordCount) }),
      icon: 'shield',
      tone: styles.toneBrown,
    },
  ];

  return (
    <ul className={styles.stats} aria-label={t('stockOverview.summaryAria')}>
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
