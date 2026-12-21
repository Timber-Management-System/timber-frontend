import type { InspectionStats as InspectionStatsData } from '../types';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';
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

function buildCards(stats: InspectionStatsData, t: ReturnType<typeof useT>): Card[] {
  return [
    {
      key: 'pending',
      title: t('qualityGrading.stats.pending'),
      value: String(stats.pending),
      caption: stats.dueToday === 1
        ? t('qualityGrading.stats.dueTodayOne', { count: stats.dueToday })
        : t('qualityGrading.stats.dueToday', { count: stats.dueToday }),
      icon: 'clock',
      tone: 'warn',
    },
    {
      key: 'inspected',
      title: t('qualityGrading.stats.inspectedToday'),
      value: String(stats.inspectedToday),
      caption: t('qualityGrading.stats.assessed', { volume: formatVolume(stats.assessedVolume) }),
      icon: 'clipboardCheck',
      tone: 'info',
    },
    {
      key: 'passed',
      title: t('qualityGrading.stats.passed'),
      value: String(stats.passed),
      caption: t('qualityGrading.stats.passRate', { rate: stats.passRate }),
      icon: 'tick',
      tone: 'ok',
    },
    {
      key: 'rejected',
      title: t('qualityGrading.stats.rejected'),
      value: String(stats.rejected),
      caption: t('qualityGrading.stats.isolated', { volume: formatVolume(stats.isolatedVolume) }),
      icon: 'close',
      tone: 'crit',
    },
  ];
}

/** The four KPI cards. Demonstration figures plus whatever was submitted in this session. */
export function InspectionStats({ stats, loading }: { stats: InspectionStatsData; loading: boolean }) {
  const t = useT();
  return (
    <section className={styles.stats} aria-label={t('qualityGrading.stats.aria')} aria-busy={loading || undefined}>
      {buildCards(stats, t).map((card) => (
        <article key={card.key} className={`${styles.statCard} ${TONE_CLASS[card.tone]}`}>
          <div className={styles.statHead}>
            <h2 className={styles.statTitle}>{card.title}</h2>
            <span className={styles.statIcon}>
              <Glyph name={card.icon} size={16} />
            </span>
          </div>
          <p className={styles.statValue}>{loading ? '–' : card.value}</p>
          <p className={styles.statCaption}>{loading ? t('common.loading') : card.caption}</p>
        </article>
      ))}
    </section>
  );
}
