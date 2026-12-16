'use client';

/**
 * FR-24 Log receipts: deliveries arriving at the yard, with the standard page layout
 * (PageHeader, StatTiles, FilterBar, DataTable) used by every other list screen.
 */
import { useEffect, useMemo, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { getTrips, resetDemo } from '../api/receivingApi';
import type { Trip } from '../types/log-receiving.types';

import ReceiptModal from './ReceiptModal';
import { ReceivingFormDialog } from './ReceiveLogs';

type TripStatus = Trip['status'];

const STATUSES: TripStatus[] = ['Pending', 'In Progress', 'Completed'];

/** Translation key for each status (the stored values are the backend's). */
const STATUS_KEY: Record<TripStatus, string> = {
  Pending: 'pending',
  'In Progress': 'inProgress',
  Completed: 'completed',
};

const STATUS_TONE: Record<TripStatus, BadgeTone> = {
  Pending: 'neutral',
  'In Progress': 'warn',
  Completed: 'ok',
};

export default function Dashboard() {
  const t = useT();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [editing, setEditing] = useState<Trip | null>(null);
  const [selectedReceipt, setSelectedReceipt] = useState<Trip | null>(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<TripStatus | ''>('');

  useEffect(() => {
    // Mock data lives in the browser, so it is read after the first render.
    const timer = window.setTimeout(() => setTrips(getTrips()), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const count = (s: TripStatus) => trips.filter((trip) => trip.status === s).length;
  const statusLabel = (s: TripStatus) => t(`logReceiving.status.${STATUS_KEY[s]}`);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trips.filter(
      (trip) =>
        (!status || trip.status === status) &&
        (!q || [trip.id, trip.origin, trip.vehicle].some((v) => v.toLowerCase().includes(q))),
    );
  }, [trips, query, status]);

  const showStatus = (s: TripStatus) => setStatus((current) => (current === s ? '' : s));
  const clearFilters = () => {
    setQuery('');
    setStatus('');
  };

  function closeReceivingDialog() {
    setEditing(null);
    setTrips(getTrips());
  }

  function reset() {
    resetDemo();
    setTrips(getTrips());
    setEditing(null);
    setSelectedReceipt(null);
  }

  const open = (trip: Trip) => (trip.status === 'Completed' ? setSelectedReceipt(trip) : setEditing(trip));
  const actionLabel = (trip: Trip) =>
    t(
      trip.status === 'Completed'
        ? 'logReceiving.viewReceipt'
        : trip.status === 'In Progress'
          ? 'logReceiving.continue'
          : 'logReceiving.start',
    );

  return (
    <PageBody>
      <PageHeader
        title={t('logReceiving.title')}
        description={t('logReceiving.description')}
        actions={
          <Button variant="secondary" leftIcon={<Icon name="refresh" />} onClick={reset}>
            {t('logReceiving.resetDemo')}
          </Button>
        }
      />

      <StatTiles
        label={t('ui.summary')}
        tiles={[
          {
            id: 'pending',
            label: t('logReceiving.stats.pending'),
            value: count('Pending'),
            unit: t('logReceiving.trips'),
            hint: t('logReceiving.stats.pendingHint'),
            icon: 'truck',
            tone: count('Pending') ? 'warn' : 'neutral',
            onClick: () => showStatus('Pending'),
            active: status === 'Pending',
          },
          {
            id: 'progress',
            label: t('logReceiving.stats.inProgress'),
            value: count('In Progress'),
            unit: t('logReceiving.trips'),
            hint: t('logReceiving.stats.inProgressHint'),
            icon: 'clock',
            tone: 'neutral',
            onClick: () => showStatus('In Progress'),
            active: status === 'In Progress',
          },
          {
            id: 'completed',
            label: t('logReceiving.stats.completed'),
            value: count('Completed'),
            unit: t('logReceiving.trips'),
            hint: t('logReceiving.stats.completedHint'),
            icon: 'check',
            tone: 'ok',
            onClick: () => showStatus('Completed'),
            active: status === 'Completed',
          },
        ]}
      />

      <FilterBar
        search={{
          label: t('common.search'),
          value: query,
          onChange: setQuery,
          placeholder: t('logReceiving.searchPlaceholder'),
        }}
        activeCount={status ? 1 : 0}
        onClear={status || query ? clearFilters : undefined}
        summary={t('ui.showing', { count: rows.length, total: trips.length })}
      >
        <SelectField
          label={t('logReceiving.cols.status')}
          value={status}
          onChange={(e) => setStatus(e.target.value as TripStatus | '')}
          options={[
            { value: '', label: t('logReceiving.allStatuses') },
            ...STATUSES.map((s) => ({ value: s, label: statusLabel(s) })),
          ]}
        />
      </FilterBar>

      <DataTable
        caption={t('logReceiving.tableTitle')}
        minWidth={760}
        empty={
          <EmptyState
            icon="truck"
            title={trips.length ? t('ui.noMatch') : t('logReceiving.empty')}
            text={trips.length ? t('ui.noMatchHint') : t('logReceiving.emptyHint')}
          />
        }
      >
        <thead>
          <tr>
            <th scope="col">{t('logReceiving.cols.trip')}</th>
            <th scope="col">{t('logReceiving.cols.origin')}</th>
            <th scope="col">{t('logReceiving.cols.vehicle')}</th>
            <th scope="col" className={tableStyles.num}>
              {t('logReceiving.cols.expected')}
            </th>
            <th scope="col" className={tableStyles.num}>
              {t('logReceiving.cols.received')}
            </th>
            <th scope="col">{t('logReceiving.cols.status')}</th>
            <th scope="col" className={tableStyles.actions}>
              <span className="sr-only">{t('logReceiving.cols.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((trip) => (
            <tr key={trip.id}>
              <td className={tableStyles.mono}>{trip.id}</td>
              <td>{trip.origin}</td>
              <td className={tableStyles.mono}>{trip.vehicle}</td>
              <td className={tableStyles.num}>{t('logReceiving.logCount', { count: trip.logIds.length })}</td>
              <td className={tableStyles.num}>{t('logReceiving.logCount', { count: trip.received.length })}</td>
              <td>
                <Badge tone={STATUS_TONE[trip.status]}>{statusLabel(trip.status)}</Badge>
              </td>
              <td className={tableStyles.actions}>
                <Button
                  size="sm"
                  variant={trip.status === 'Completed' ? 'ghost' : 'secondary'}
                  onClick={() => open(trip)}
                  aria-label={`${actionLabel(trip)} ${trip.id}`}
                >
                  {actionLabel(trip)}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>

      {editing && <ReceivingFormDialog key={editing.id} trip={editing} onClose={closeReceivingDialog} />}

      {selectedReceipt && <ReceiptModal trip={selectedReceipt} onClose={() => setSelectedReceipt(null)} />}
    </PageBody>
  );
}
