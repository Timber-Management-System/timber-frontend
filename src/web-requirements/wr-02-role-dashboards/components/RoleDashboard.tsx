'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Callout } from '@/shared/components/ui/Callout';
import { StatCardGroup } from '@/shared/components/ui/StatCardGroup';
import { USE_MOCK_API } from '@/shared/lib/api-client';
import { canOpenPath } from '@/shared/lib/auth/permissions';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { useT, useTranslateOr } from '@/web-requirements/wr-08-multi-language';

import { getDashboard } from '../api/dashboard.api';
import type { Dashboard } from '../types/dashboard.types';

import styles from './Dashboard.module.css';
import {
  KpiTile,
  WelcomeBanner,
  WidgetCard,
  type Label,
  type WidgetWords,
} from './Widgets';

const BANNER_KPI_COUNT = 3;

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function partOfDay(): 'morning' | 'afternoon' | 'evening' {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: 'numeric',
      timeZone: 'Asia/Colombo',
    }).format(new Date()),
  );

  return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
}

function todayDate(): string {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Colombo',
  }).format(new Date());
}

/**
 * WR-02 Role-based dashboard.
 * Welcome banner → At a glance figures → charts, alerts and tables → quick actions.
 */
export function RoleDashboard() {
  const t = useT();
  const tOr = useTranslateOr();
  const router = useRouter();
  const { user } = useSession();

  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [failed, setFailed] = useState(false);

  const isCustomer = user?.role === 'CUSTOMER';

  useEffect(() => {
    if (!user) return;

    if (isCustomer) {
      router.replace('/portal');
      return;
    }

    let active = true;

    getDashboard(user.role, user.permissions)
      .then((d) => {
        if (active) setDashboard(d);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [user, isCustomer, router]);

  const label: Label = (english) => tOr(`dash.${slug(english)}`, english);

  const words: WidgetWords = {
    viewAll: t('common.viewAll'),
    trace: t('dashboard.trace'),
    critical: t('dashboard.critical'),
    comingWith: (req) => t('dashboard.comingWith', { requirement: req }),
    criticalCount: (n) => t('dashboard.criticalCount', { count: n }),
    updateCount: (n) =>
      t(n === 1 ? 'dashboard.updateCountOne' : 'dashboard.updateCount', {
        count: n,
      }),
  };

  if (failed) {
    return (
      <div className={styles.page}>
        <Callout tone="crit">{t('common.loadError')}</Callout>
      </div>
    );
  }

  if (!dashboard || !user) {
    return (
      <div className={styles.page} aria-busy="true">
        <div className={[styles.hero, styles.skeleton].join(' ')} />

        <div className={styles.kpis}>
          {Array.from({ length: 4 }, (_, i) => (
            <div
              key={i}
              className={[styles.kpi, styles.skeleton].join(' ')}
            />
          ))}
        </div>

        <span className="sr-only" role="status">
          {t('common.loading')}
        </span>
      </div>
    );
  }

  const quickActions = (dashboard.quickActions ?? []).filter((a) =>
    canOpenPath(user.permissions, a.href),
  );

  const firstName = user.fullName.split(/\s+/)[0];

  const bannerKpis = dashboard.kpis.slice(0, BANNER_KPI_COUNT);
  const glanceKpis = dashboard.kpis.slice(BANNER_KPI_COUNT);

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('dashboard.home') }]}
        title={label(dashboard.title)}
      />

      <WelcomeBanner
        greeting={t(`dashboard.greeting.${partOfDay()}`, {
          name: firstName,
        })}
        intro={dashboard.intro}
        action={quickActions[0]}
        secondaryAction={quickActions[1]}
        todayLabel={todayDate()}
        dateLabel=""
        highlights={bannerKpis}
        label={label}
      />

      {dashboard.notice && (
        <div className={styles.notice}>
          <Callout tone="info">{label(dashboard.notice)}</Callout>
        </div>
      )}

      {glanceKpis.length > 0 && (
        <section aria-labelledby="at-a-glance">
          <div className={styles.sectionTitle}>
            <h2 id="at-a-glance">{t('dashboard.atAGlance')}</h2>

            {USE_MOCK_API && (
              <span className={styles.sampleTag}>
                {t('dashboard.sampleData')}
              </span>
            )}
          </div>

          <StatCardGroup>
            {glanceKpis.map((k) => (
              <KpiTile key={k.label} kpi={k} label={label} />
            ))}
          </StatCardGroup>
        </section>
      )}

      <div className={styles.widgets}>
        {dashboard.widgets.map((w) => (
          <WidgetCard
            key={w.title}
            widget={w}
            label={label}
            words={words}
            quickActions={quickActions}
          />
        ))}
      </div>
    </div>
  );
}
