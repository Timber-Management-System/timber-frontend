'use client';

/**
 * S-11.1 Reports hub: every report the signed-in user may open, with what it answers, in one place.
 * Each card opens the report, and offers "Export" (CSV now) and "Schedule" (emailed regularly).
 */
import Link from 'next/link';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { buttonClassName } from '@/shared/components/ui/Button';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Icon } from '@/shared/components/ui/Icon';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { reportsFor } from '../utils/catalog';

import styles from './Exports.module.css';

export function ReportsHubPage() {
  const t = useT();
  const { user } = useSession();
  const canSchedule = usePermission('reports', 'C');
  const reports = reportsFor(user?.permissions, user?.role);

  return (
    <PageBody>
      <PageHeader
        title={t('exports.hub.title')}
        description={t('exports.hub.description')}
        actions={
          <Link className={buttonClassName({ variant: 'secondary' })} href="/reports/export-scheduled">
            {t('exports.title')}
          </Link>
        }
      />

      {reports.length === 0 ? (
        <EmptyState icon="chart" title={t('exports.hub.empty')} text={t('exports.hub.emptyHint')} />
      ) : (
        <ul className={styles.cards}>
          {reports.map((r) => (
            <li key={r.id} className={styles.card}>
              <div className={styles.cardHead}>
                <span className={styles.cardIcon} aria-hidden="true">
                  <Icon name={r.icon} />
                </span>
                <span className={styles.req}>{r.requirement}</span>
              </div>
              <h2 className={styles.cardTitle}>
                <Link href={r.href} className={styles.cardLink}>
                  {t(`exports.report.${r.id}.title`)}
                </Link>
              </h2>
              <p className={styles.cardText}>{t(`exports.report.${r.id}.answers`)}</p>
              <div className={styles.cardActions}>
                <Link className={buttonClassName({ variant: 'primary', size: 'sm' })} href={r.href}>
                  {t('exports.hub.open')}
                </Link>
                {r.source && (
                  <Link
                    className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                    href={`/reports/export-scheduled?action=export&report=${r.id}`}
                  >
                    {t('exports.hub.export')}
                  </Link>
                )}
                {canSchedule && (
                  <Link
                    className={buttonClassName({ variant: 'ghost', size: 'sm' })}
                    href={`/reports/export-scheduled?action=schedule&report=${r.id}`}
                  >
                    {t('exports.hub.schedule')}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </PageBody>
  );
}
