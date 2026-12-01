import type { InspectionStats as InspectionStatsData } from '../types';
import { formatVolume } from '../utils/inspection-helpers';
import { Glyph, type GlyphName } from './InspectionIcons';

import styles from '../styles/quality-grading.module.css';

interface Card {
  key: string;
  title: string;
  value: string;
  caption: string;
  icon: GlyphName;
  tone: 'warn' | 'info' | 'ok' | 'crit';
}

const TONE_CLASS = {
  warn: styles.toneWarn,
  info: styles.toneInfo,
  ok: styles.toneOk,
  crit: styles.toneCrit,
};

function buildCards(stats: InspectionStatsData): Card[] {
  return [
    {
      key: 'pending',
      title: 'Pending Inspections',
      value: String(stats.pending),
      caption: `${stats.dueToday} ${stats.dueToday === 1 ? 'inspection' : 'inspections'} due today`,
      icon: 'clock',
      tone: 'warn',
    },
    {
      key: 'inspected',
      title: 'Inspected Today',
      value: String(stats.inspectedToday),
      caption: `${formatVolume(stats.assessedVolume)} assessed`,
      icon: 'clipboardCheck',
      tone: 'info',
    },
    {
      key: 'passed',
      title: 'Passed Inspections',
      value: String(stats.passed),
      caption: `${stats.passRate}% pass rate today`,
      icon: 'tick',
      tone: 'ok',
    },
    {
      key: 'rejected',
      title: 'Rejected Inspections',
      value: String(stats.rejected),
      caption: `${formatVolume(stats.isolatedVolume)} isolated from sales`,
      icon: 'close',
      tone: 'crit',
    },
  ];
}

/** The four KPI cards. Demonstration figures plus whatever was submitted in this session. */
export function InspectionStats({ stats, loading }: { stats: InspectionStatsData; loading: boolean }) {
  return (
    <section className={styles.stats} aria-label="Inspection statistics" aria-busy={loading || undefined}>
      {buildCards(stats).map((card) => (
        <article key={card.key} className={`${styles.statCard} ${TONE_CLASS[card.tone]}`}>
          <div className={styles.statHead}>
            <h2 className={styles.statTitle}>{card.title}</h2>
            <span className={styles.statIcon}>
              <Glyph name={card.icon} size={16} />
            </span>
          </div>
          <p className={styles.statValue}>{loading ? '–' : card.value}</p>
          <p className={styles.statCaption}>{loading ? 'Loading…' : card.caption}</p>
        </article>
      ))}
    </section>
  );
}
