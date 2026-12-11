'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatTime } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { useTripManagement } from '../hooks/useTripManagement';
import { useFr20T } from '../i18n/messages';
import { computeTripKpis, filterTrips } from '../schemas/trip.schema';
import type { TripListFilters, TripStatus } from '../types/trip.types';

import styles from './TripsPage.module.css';

const STATUS_TONE: Record<TripStatus, BadgeTone> = {
  PLANNED: 'neutral',
  IN_TRANSIT: 'warn',
  DISCREPANCY: 'crit',
  DELIVERED: 'ok',
};

const STATUSES: TripStatus[] = ['PLANNED', 'IN_TRANSIT', 'DISCREPANCY', 'DELIVERED'];

const NO_FILTERS: TripListFilters = { query: '', status: 'ALL', origin: 'ALL', dateRange: 'ALL' };

export function TripsPage() {
  const t = useFr20T();
  const locale = useLocale();
  const canCreate = usePermission('transport', 'C');
  const { trips, loading, error } = useTripManagement();

  // The filter boxes (draft) only change the table when "Apply" is pressed (applied).
  const [draft, setDraft] = useState<TripListFilters>(NO_FILTERS);
  const [applied, setApplied] = useState<TripListFilters>(NO_FILTERS);

  const today = companyToday();
  const kpis = useMemo(() => computeTripKpis(trips, today), [trips, today]);
  const origins = useMemo(() => [...new Set(trips.map((x) => x.originSite))].sort(), [trips]);
  const filtered = useMemo(() => filterTrips(trips, applied, today), [trips, applied, today]);

  function apply() {
    setApplied(draft);
  }

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('fr20.breadcrumb.transport') },
          { label: t('fr20.breadcrumb.trips') },
        ]}
        title={t('fr20.title')}
        actions={
          canCreate ? (
            <Link href="/transport/trips/new" className={buttonClassName({ variant: 'primary' })}>
              <Icon name="plus" size={16} />
              {t('fr20.actions.createTrip')}
            </Link>
          ) : undefined
        }
      />

      {error ? <Callout tone="crit">{t('common.loadError')}</Callout> : null}

      <StatTiles
        label={t('ui.summary')}
        tiles={[
          { id: 'inTransit', label: t('fr20.kpi.inTransit'), value: kpis.inTransit, icon: 'truck', tone: 'warn' },
          { id: 'delivered', label: t('fr20.kpi.delivered'), value: kpis.deliveredThisMonth, icon: 'check', tone: 'ok' },
          {
            id: 'discrepancies',
            label: t('fr20.kpi.discrepancies'),
            value: kpis.discrepancies,
            icon: 'warning',
            tone: kpis.discrepancies ? 'crit' : 'neutral',
          },
          { id: 'logsInTransit', label: t('fr20.kpi.logsInTransit'), value: kpis.logsInTransit, icon: 'tree' },
        ]}
      />

      <div className={styles.filters}>
        <TextField
          label={t('fr20.filter.search')}
          placeholder={t('fr20.filter.searchPlaceholder')}
          value={draft.query}
          onChange={(e) => setDraft({ ...draft, query: e.target.value })}
        />
        <SelectField
          label={t('fr20.filter.status')}
          value={draft.status}
          onChange={(e) => setDraft({ ...draft, status: e.target.value as TripListFilters['status'] })}
          options={[
            { value: 'ALL', label: t('fr20.filter.allStatuses') },
            ...STATUSES.map((s) => ({ value: s, label: t(`fr20.status.${s}`) })),
          ]}
        />
        <SelectField
          label={t('fr20.filter.origin')}
          value={draft.origin}
          onChange={(e) => setDraft({ ...draft, origin: e.target.value })}
          options={[
            { value: 'ALL', label: t('fr20.filter.allOrigins') },
            ...origins.map((o) => ({ value: o, label: o })),
          ]}
        />
        <SelectField
          label={t('fr20.filter.date')}
          value={draft.dateRange}
          onChange={(e) => setDraft({ ...draft, dateRange: e.target.value as TripListFilters['dateRange'] })}
          options={[
            { value: 'ALL', label: t('fr20.filter.allDates') },
            { value: 'THIS_WEEK', label: t('fr20.filter.thisWeek') },
            { value: 'THIS_MONTH', label: t('fr20.filter.thisMonth') },
          ]}
        />
        <Button onClick={apply}>{t('common.apply')}</Button>
      </div>

      {loading || filtered.length === 0 ? (
        <div className={styles.tableCard}>
          <p className={styles.message}>{loading ? t('common.loading') : t('fr20.filter.empty')}</p>
        </div>
      ) : (
        <DataTable caption={t('fr20.title')} minWidth={960}>
          <thead>
            <tr>
              <th scope="col">{t('fr20.col.trip')}</th>
              <th scope="col">{t('fr20.col.vehicle')}</th>
              <th scope="col">{t('fr20.col.driver')}</th>
              <th scope="col">{t('fr20.col.route')}</th>
              <th scope="col">{t('fr20.col.permit')}</th>
              <th scope="col" className={tableStyles.num}>
                {t('fr20.col.logs')}
              </th>
              <th scope="col" className={tableStyles.num}>
                {t('fr20.col.volume')}
              </th>
              <th scope="col">{t('fr20.col.departed')}</th>
              <th scope="col">{t('fr20.col.status')}</th>
              <th scope="col" className={tableStyles.actions}>
                {t('fr20.col.actions')}
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((trip) => {
              const loaded = trip.logs.length;
              const logsText =
                loaded === 0
                  ? '-'
                  : trip.receivedCount !== undefined && trip.receivedCount !== loaded
                    ? `${loaded} / ${trip.receivedCount}`
                    : String(loaded);
              return (
                <tr key={trip.id}>
                  <td className={`${tableStyles.mono} ${tableStyles.strong}`}>{trip.tripCode}</td>
                  <td>{trip.vehicleNo}</td>
                  <td>{trip.driverName}</td>
                  <td>
                    {trip.originSite} → {trip.destinationMill}
                  </td>
                  <td className={tableStyles.mono}>{trip.permitRef || '-'}</td>
                  <td className={tableStyles.num}>{logsText}</td>
                  <td className={tableStyles.num}>{loaded === 0 ? '-' : `${trip.volumeM3.toFixed(1)} m³`}</td>
                  <td>
                    {formatDate(trip.departedAt, locale)}
                    <div className={styles.subText}>{formatTime(trip.departedAt, locale)}</div>
                  </td>
                  <td>
                    <Badge tone={STATUS_TONE[trip.status]}>{t(`fr20.status.${trip.status}`)}</Badge>
                  </td>
                  <td className={tableStyles.actions}>
                    {trip.deliveryNoteNo ? (
                      <Link
                        href={`/transport/delivery-notes/${trip.deliveryNoteNo}`}
                        className={buttonClassName({ variant: 'ghost', size: 'sm' })}
                      >
                        {t('fr20.actions.deliveryNote')}
                      </Link>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
    </div>
  );
}
