'use client';

/** The four summary cards at the top of S-02.7 (verified scans, pending, reports, retention). */
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { DocSummary } from '../types/permit-document.types';

import styles from './PermitDocumentsPage.module.css';

interface CardData {
  key: string;
  icon: IconName;
  tone: 'ok' | 'warn' | 'wood' | 'green';
  title: string;
  value: string;
  label: string;
  hint: string;
}

export function SummaryCards({ summary, loading }: { summary: DocSummary; loading: boolean }) {
  const t = useT();
  const value = (n: number) => (loading ? '–' : String(n));
  const by = summary.verifiedByCategory;

  const cards: CardData[] = [
    {
      key: 'verified',
      icon: 'file',
      tone: 'ok',
      title: t('permitDocs.cards.uploaded'),
      value: value(summary.verified),
      label: t('permitDocs.cards.verifiedScans'),
      hint: t('permitDocs.cards.byCategory', {
        licences: by.COMPANY_LICENCE,
        felling: by.FELLING_PERMIT,
        transport: by.TRANSPORT_PERMIT,
      }),
    },
    {
      key: 'pending',
      icon: 'clock',
      tone: 'warn',
      title: t('permitDocs.cards.pending'),
      value: value(summary.pending),
      label: t('permitDocs.cards.awaitingSignOff'),
      hint:
        summary.overdueSla > 0
          ? t('permitDocs.cards.pendingSlaHint', { n: summary.overdueSla })
          : t('permitDocs.cards.pendingHint'),
    },
    {
      key: 'reports',
      icon: 'clipboard',
      tone: 'wood',
      title: t('permitDocs.cards.reports'),
      value: value(summary.reports),
      label: t('permitDocs.cards.regulatorReady'),
      hint: t('permitDocs.cards.reportsHint'),
    },
    {
      key: 'retention',
      icon: 'lock',
      tone: 'green',
      title: t('permitDocs.cards.retention'),
      value: t('permitDocs.cards.years', { n: summary.retentionYears }),
      label: t('permitDocs.cards.lockedArchive'),
      hint:
        summary.legalHolds > 0
          ? t('permitDocs.cards.retentionHoldHint', { n: summary.legalHolds })
          : t('permitDocs.cards.retentionHint'),
    },
  ];

  return (
    <ul className={styles.cards} aria-label={t('permitDocs.cards.label')}>
      {cards.map((card) => (
        <li key={card.key} className={styles.statCard}>
          <div className={styles.statHead}>
            <h2 className={styles.statTitle}>{card.title}</h2>
            <span className={[styles.statIcon, styles[`icon_${card.tone}`]].join(' ')} aria-hidden="true">
              <Icon name={card.icon} size={18} />
            </span>
          </div>
          <p className={styles.statValue}>
            <strong>{card.value}</strong> <span>{card.label}</span>
          </p>
          <p className={styles.statHint}>{card.hint}</p>
        </li>
      ))}
    </ul>
  );
}
