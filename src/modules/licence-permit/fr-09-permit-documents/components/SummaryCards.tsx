'use client';

/** The four summary cards at the top of S-02.7 (verified scans, pending, reports, retention). */
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { StatCard, type StatCardTone } from '@/shared/components/ui/StatCard';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { DocSummary } from '../types/permit-document.types';

import styles from './PermitDocumentsPage.module.css';

interface CardData {
  key: string;
  icon: IconName;
  tone: StatCardTone;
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
      tone: 'success',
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
      tone: 'warning',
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
      tone: 'neutral',
      title: t('permitDocs.cards.reports'),
      value: value(summary.reports),
      label: t('permitDocs.cards.regulatorReady'),
      hint: t('permitDocs.cards.reportsHint'),
    },
    {
      key: 'retention',
      icon: 'lock',
      tone: 'primary',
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
        <li key={card.key} className={styles.cardItem}>
          <StatCard
            title={card.title}
            value={card.value}
            unit={card.label}
            subtitle={card.hint}
            icon={<Icon name={card.icon} size={18} />}
            tone={card.tone}
          />
        </li>
      ))}
    </ul>
  );
}