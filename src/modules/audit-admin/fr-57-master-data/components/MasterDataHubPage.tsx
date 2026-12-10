'use client';

/**
 * S-22.1 Master data hub: one card per list, with its count and approval status.
 * Phase 1 opens only Species; the other cards open in later phases (see PLAN.md).
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { getSpeciesSummary } from '../api/species.api';
import type { SpeciesSummary } from '../types/species.types';

import styles from './MasterDataHubPage.module.css';

interface HubCard {
  id: 'species' | 'grades' | 'products' | 'units' | 'locations' | 'tax' | 'volume' | 'reasons';
  icon: IconName;
  /** Sample counts from the wireframe; each list's own phase replaces them with live numbers. */
  count?: number;
  approval: 'approved' | 'pending';
  /** Set when the list's screen exists. */
  href?: string;
}

const CARDS: HubCard[] = [
  { id: 'species', icon: 'tree', approval: 'approved', href: '/audit-admin/master-data/species' },
  { id: 'grades', icon: 'clipboard', count: 5, approval: 'approved' },
  { id: 'products', icon: 'box', count: 62, approval: 'approved' },
  { id: 'units', icon: 'chart', count: 6, approval: 'approved' },
  { id: 'locations', icon: 'mapPin', count: 18, approval: 'approved' },
  { id: 'tax', icon: 'wallet', count: 3, approval: 'pending' },
  { id: 'volume', icon: 'axe', approval: 'approved', href: '/audit-admin/master-data/volume-settings' },
  { id: 'reasons', icon: 'file', approval: 'approved' },
];

export function MasterDataHubPage() {
  const t = useT();
  const canRead = usePermission('users-settings', 'R');
  const [species, setSpecies] = useState<SpeciesSummary | null>(null);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    getSpeciesSummary()
      .then((s) => {
        if (active) setSpecies(s);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [canRead]);

  const summary = (card: HubCard): string => {
    if (card.id === 'species') {
      return species
        ? t('masterData.cards.species.summary', { count: species.total, protected: species.protectedCount })
        : '…';
    }
    return t(`masterData.cards.${card.id}.summary`, { count: card.count ?? 0 });
  };

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('masterData.admin') }, { label: t('masterData.title') }]}
        title={t('masterData.title')}
        actions={
          <>
            <Button variant="secondary" disabled title={t('masterData.soon')}>
              {t('masterData.import')}
            </Button>
            <Button variant="secondary" disabled title={t('masterData.soon')}>
              {t('masterData.history')}
            </Button>
          </>
        }
      />

      <Callout tone="info">{t('masterData.notice')}</Callout>

      <ul className={styles.grid}>
        {CARDS.map((card) => (
          <li key={card.id} className={styles.card}>
            <span className={styles.icon} aria-hidden="true">
              <Icon name={card.icon} size={18} />
            </span>
            <h2 className={styles.title}>{t(`masterData.cards.${card.id}.title`)}</h2>
            <p className={styles.summary}>{summary(card)}</p>
            <Badge tone={card.approval === 'approved' ? 'ok' : 'warn'}>
              {t(`masterData.approval.${card.approval}`)}
            </Badge>
            {card.href ? (
              <Link href={card.href} className={buttonClassName({ variant: 'secondary', className: styles.open })}>
                {t('masterData.open')}
              </Link>
            ) : (
              <Button variant="secondary" disabled title={t('masterData.soon')} className={styles.open}>
                {t('masterData.open')}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
