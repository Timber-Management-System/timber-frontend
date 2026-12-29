'use client';

/**
 * S-22.1 Master data hub: one card per list, with its count and approval status.
 * Change history shows how many changes wait for a second person (BR-07).
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon, type IconName } from '@/shared/components/ui/Icon';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { listPendingChanges } from '../api/changes.api';
import { getGradeRules, listGrades } from '../api/grades.api';
import { listProductSizes, listUnits } from '../api/lists.api';
import { listLocations } from '../api/locations.api';
import { getSpeciesSummary } from '../api/species.api';
import { listTaxRates } from '../api/tax-rates.api';
import type { SpeciesSummary } from '../types/species.types';

import styles from './MasterDataHubPage.module.css';

interface HubCard {
  id: 'species' | 'grades' | 'products' | 'units' | 'locations' | 'tax' | 'volume' | 'reasons';
  icon: IconName;
  approval: 'approved' | 'pending';
  href: string;
}

const CARDS: HubCard[] = [
  { id: 'species', icon: 'tree', approval: 'approved', href: '/audit-admin/master-data/species' },
  { id: 'grades', icon: 'clipboard', approval: 'approved', href: '/audit-admin/master-data/grades' },
  { id: 'products', icon: 'box', approval: 'approved', href: '/audit-admin/master-data/products' },
  { id: 'units', icon: 'chart', approval: 'approved', href: '/audit-admin/master-data/units' },
  { id: 'locations', icon: 'mapPin', approval: 'approved', href: '/audit-admin/master-data/locations' },
  { id: 'tax', icon: 'wallet', approval: 'approved', href: '/audit-admin/master-data/tax-rates' },
  { id: 'volume', icon: 'axe', approval: 'approved', href: '/audit-admin/master-data/volume-settings' },
  { id: 'reasons', icon: 'file', approval: 'approved', href: '/audit-admin/master-data/reason-codes' },
];

export function MasterDataHubPage() {
  const t = useT();
  const canRead = usePermission('users-settings', 'R');
  const canCreate = usePermission('users-settings', 'C');
  const [products, setProducts] = useState<number | null>(null);
  const [units, setUnits] = useState<number | null>(null);
  const [waitingCount, setWaitingCount] = useState(0);
  const [species, setSpecies] = useState<SpeciesSummary | null>(null);
  const [locations, setLocations] = useState<number | null>(null);
  const [tax, setTax] = useState<{ active: number; pending: boolean } | null>(null);
  const [grades, setGrades] = useState<{ active: number; pending: boolean } | null>(null);

  useEffect(() => {
    if (!canRead) return;
    let active = true;
    getSpeciesSummary()
      .then((s) => {
        if (active) setSpecies(s);
      })
      .catch(() => undefined);
    listProductSizes()
      .then((rows) => {
        if (active) setProducts(rows.filter((p) => p.active).length);
      })
      .catch(() => undefined);
    listUnits()
      .then((rows) => {
        if (active) setUnits(rows.filter((u) => u.active).length);
      })
      .catch(() => undefined);
    listPendingChanges()
      .then((rows) => {
        if (active) setWaitingCount(rows.length);
      })
      .catch(() => undefined);
    listLocations()
      .then((rows) => {
        if (active) setLocations(rows.filter((l) => l.active).length);
      })
      .catch(() => undefined);
    Promise.all([listGrades(), getGradeRules()])
      .then(([rows, rules]) => {
        if (active) setGrades({ active: rows.filter((g) => g.active).length, pending: Boolean(rules.pending) });
      })
      .catch(() => undefined);
    listTaxRates()
      .then((rows) => {
        if (active) {
          setTax({
            active: rows.filter((r) => r.status === 'ACTIVE').length,
            pending: rows.some((r) => r.status === 'PENDING'),
          });
        }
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
    const counts: Partial<Record<HubCard['id'], number | null>> = {
      grades: grades?.active ?? null,
      products,
      units,
      locations,
      tax: tax?.active ?? null,
    };
    const live = counts[card.id];
    if (live === null) return '…';
    return t(`masterData.cards.${card.id}.summary`, { count: live ?? 0 });
  };

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('masterData.admin') }, { label: t('masterData.title') }]}
        title={t('masterData.title')}
        actions={
          canRead && (
            <>
              {canCreate && (
                <Link href="/audit-admin/master-data/import" className={buttonClassName({ variant: 'secondary' })}>
                  {t('masterData.import')}
                </Link>
              )}
              <Link href="/audit-admin/master-data/changes" className={buttonClassName({ variant: 'secondary' })}>
                {t('masterData.history')}
                {waitingCount > 0 && <Badge tone="warn">{waitingCount}</Badge>}
              </Link>
            </>
          )
        }
      />

      <Callout tone="info">{t('masterData.notice')}</Callout>

      <ul className={styles.grid}>
        {CARDS.map((card) => {
          const waiting = (card.id === 'tax' && tax?.pending) || (card.id === 'grades' && grades?.pending);
          const approval = waiting ? 'pending' : card.approval;
          return (
            <li key={card.id} className={styles.card}>
              <span className={styles.icon} aria-hidden="true">
                <Icon name={card.icon} size={18} />
              </span>
              <h2 className={styles.title}>{t(`masterData.cards.${card.id}.title`)}</h2>
              <p className={styles.summary}>{summary(card)}</p>
              <Badge tone={approval === 'approved' ? 'ok' : 'warn'}>{t(`masterData.approval.${approval}`)}</Badge>
              <Link href={card.href} className={buttonClassName({ variant: 'secondary', className: styles.open })}>
                {t('masterData.open')}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
