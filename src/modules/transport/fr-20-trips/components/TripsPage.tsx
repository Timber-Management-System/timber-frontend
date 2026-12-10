'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { StatCard } from '@/shared/components/ui/StatCard';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatTime } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { useTripManagement } from '../hooks/useTripManagement';
import { useFr20T } from '../i18n/messages';
import { computeTripKpis, filterTrips, paginateTrips } from '../schemas/trip.schema';
import type { TripListFilters, TripStatus } from '../types/trip.types';

import styles from './TripsPage.module.css';

const STATUS_TONE: Record<TripStatus, BadgeTone> = {
  PLANNED: 'neutral',
  IN_TRANSIT: 'warn',
  DISCREPANCY: 'crit',
  DELIVERED: 'ok',
};

const STATUSES: TripStatus[] = ['PLANNED', 'IN_TRANSIT', 'DISCREPANCY', 'DELIVERED'];

const NO_FILTERS: TripListFilters = {
  query: '',
  status: 'ALL',
  origin: 'ALL',
  dateRange: 'ALL',
};

export function TripsPage() {
  const t = useFr20T();
  const locale = useLocale();
  const canCreate = usePermission('transport', 'C');
  const { trips, loading, error } = useTripManagement();

  // The filter boxes (draft) only change the table when "Apply" is pressed (applied).
  const [draft, setDraft] = useState<TripListFilters>(NO_FILTERS);
  const [applied, setApplied] = useState<TripListFilters>(NO_FILTERS);
  const [page, setPage] = useState(1);

  const today = companyToday();
  const kpis = useMemo(() => computeTripKpis(trips, today), [trips, today]);
  const origins = useMemo(() => [...new Set(trips.map((x) => x.originSite))].sort(), [trips]);
  const filtered = useMemo(() => filterTrips(trips, applied, today), [trips, applied, today]);
  const view = useMemo(() => paginateTrips(filtered, page), [filtered, page]);

  function apply() {
    setApplied(draft);
    setPage(1);
  }

  const kpiItems = [
    {
      id: 'in-transit',
      label: t('fr20.kpi.inTransit'),
      value: String(kpis.inTransit),
      icon: <Icon name="truck" size={18} />,
      tone: 'info',
    },
    {
      id: 'delivered',
      label: t('fr20.kpi.delivered'),
      value: String(kpis.deliveredThisMonth),
      icon: <Icon name="check" size={18} />,
      tone: 'success',
    },
    {
      id: 'discrepancies',
      label: t('fr20.kpi.discrepancies'),
      value: String(kpis.discrepancies),
      icon: <Icon name="info" size={18} />,
      tone: 'danger',
    },
    {
      id: 'logs-in-transit',
      label: t('fr20.kpi.logsInTransit'),
      value: String(kpis.logsInTransit),
      icon: <Icon name="box" size={18} />,
      tone: 'neutral',
    },
  ] as const;

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('dashboard.home'), href: '/dashboard' },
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

      <div className={styles.kpiGrid}>
        {kpiItems.map((kpi) => (
          <StatCard key={kpi.id} title={kpi.label} value={kpi.value} icon={kpi.icon} tone={kpi.tone} />
        ))}
      </div>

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
            ...STATUSES.map((s) => ({
              value: s,
              label: t(`fr20.status.${s}`),
            })),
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

      <div className={styles.tableCard}>
        {loading ? (
          <p className={styles.message}>{t('common.loading')}</p>
        ) : view.total === 0 ? (
          <p className={styles.message}>{t('fr20.filter.empty')}</p>
        ) : (
          <>
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>{t('fr20.col.trip')}</th>
                    <th>{t('fr20.col.vehicle')}</th>
                    <th>{t('fr20.col.driver')}</th>
                    <th>{t('fr20.col.route')}</th>
                    <th>{t('fr20.col.permit')}</th>
                    <th>{t('fr20.col.logs')}</th>
                    <th>{t('fr20.col.volume')}</th>
                    <th>{t('fr20.col.departed')}</th>
                    <th>{t('fr20.col.status')}</th>
                    <th>{t('fr20.col.actions')}</th>
                  </tr>
                </thead>

                <tbody>
                  {view.items.map((trip) => {
                    const loaded = trip.logs.length;

                    const logsText =
                      loaded === 0
                        ? '—'
                        : trip.receivedCount !== undefined && trip.receivedCount !== loaded
                          ? `${loaded} / ${trip.receivedCount}`
                          : String(loaded);

                    return (
                      <tr key={trip.id}>
                        <td className={styles.tripCode}>{trip.tripCode}</td>
                        <td>{trip.vehicleNo}</td>
                        <td>{trip.driverName}</td>
                        <td>
                          {trip.originSite} → {trip.destinationMill}
                        </td>
                        <td className={styles.mono}>{trip.permitRef || '—'}</td>
                        <td className={styles.num}>{logsText}</td>
                        <td className={styles.num}>{loaded === 0 ? '—' : `${trip.volumeM3.toFixed(1)} m³`}</td>
                        <td>
                          {formatDate(trip.departedAt, locale)}
                          <div className={styles.subText}>{formatTime(trip.departedAt, locale)}</div>
                        </td>
                        <td>
                          <Badge tone={STATUS_TONE[trip.status]}>{t(`fr20.status.${trip.status}`)}</Badge>
                        </td>
                        <td>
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
              </table>
            </div>

            <div className={styles.footer}>
              <span>
                {t('fr20.showing', {
                  from: view.from,
                  to: view.to,
                  total: view.total,
                })}
              </span>

              <nav className={styles.pager} aria-label={t('common.pagination')}>
                <Button size="sm" variant="secondary" disabled={view.page <= 1} onClick={() => setPage(view.page - 1)}>
                  {t('common.prev')}
                </Button>

                {Array.from({ length: view.pageCount }, (_, i) => i + 1).map((p) => (
                  <Button
                    key={p}
                    size="sm"
                    variant={p === view.page ? 'primary' : 'secondary'}
                    aria-current={p === view.page ? 'page' : undefined}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </Button>
                ))}

                <Button
                  size="sm"
                  variant="secondary"
                  disabled={view.page >= view.pageCount}
                  onClick={() => setPage(view.page + 1)}
                >
                  {t('common.next')}
                </Button>
              </nav>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
