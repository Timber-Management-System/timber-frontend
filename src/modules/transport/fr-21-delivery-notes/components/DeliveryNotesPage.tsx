'use client';

import Link from 'next/link';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { formatDate } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { useDeliveryNotes } from '../hooks/useDeliveryNotes';
import { useFr21T } from '../i18n/messages';

import styles from './DeliveryNotesPage.module.css';

/** All delivery notes. Notes are created by dispatching a trip (FR-20), so there is no "new" button here. */
export function DeliveryNotesPage() {
  const t = useFr21T();
  const locale = useLocale();
  const { notes, loading, error } = useDeliveryNotes();

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('dashboard.home'), href: '/dashboard' },
          { label: t('fr21.breadcrumb.transport') },
          { label: t('fr21.breadcrumb.deliveryNotes') },
        ]}
        title={t('fr21.list.title')}
      />

      {error ? <Callout tone="crit">{t('common.loadError')}</Callout> : null}

      {loading || notes.length === 0 ? (
        <div className={styles.tableCard}>
          <p className={styles.message}>{loading ? t('common.loading') : t('fr21.list.empty')}</p>
        </div>
      ) : (
        <DataTable caption={t('fr21.list.title')} minWidth={960}>
          <thead>
            <tr>
              <th scope="col">{t('fr21.col.note')}</th>
              <th scope="col">{t('fr21.col.trip')}</th>
              <th scope="col">{t('fr21.col.date')}</th>
              <th scope="col">{t('fr21.col.vehicleDriver')}</th>
              <th scope="col">{t('fr21.col.route')}</th>
              <th scope="col">{t('fr21.col.permit')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('fr21.col.logs')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('fr21.col.volume')}
              </th>
              <th scope="col" className={tableStyles.actions}>
                {t('fr21.col.actions')}
              </th>
            </tr>
          </thead>
          <tbody>
            {notes.map((n) => (
              <tr key={n.noteNo}>
                <td className={`${tableStyles.mono} ${tableStyles.strong}`}>{n.noteNo}</td>
                <td className={tableStyles.mono}>{n.tripCode}</td>
                <td>{formatDate(n.issuedDate, locale)}</td>
                <td>
                  {n.vehicleNo}
                  <div className={styles.subText}>{n.driverName}</div>
                </td>
                <td>
                  {n.originSite} → {n.destinationMill}
                </td>
                <td className={tableStyles.mono}>{n.permitRef || '-'}</td>
                <td className={tableStyles.num}>{n.totalLogs}</td>
                <td className={tableStyles.num}>{n.totalVolumeM3.toFixed(3)}</td>
                <td className={tableStyles.actions}>
                  <Link
                    href={`/transport/delivery-notes/${n.noteNo}`}
                    className={buttonClassName({ variant: 'ghost', size: 'sm' })}
                  >
                    {t('fr21.actions.open')}
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}
