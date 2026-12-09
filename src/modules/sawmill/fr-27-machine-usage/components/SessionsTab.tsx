'use client';

/** FR-27 · Sessions list with filters and totals for what is shown. */
import { useMemo, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { TextField } from '@/shared/components/ui/TextField';
import { formatTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { DowntimeRecord, Machine, MachineSession } from '../types';
import { isoToDateInput, toDateInput } from '../utils/format';
import { downtimeHours, formatHours, sessionHours } from '../utils/hours';

export function SessionsTab({
  machines,
  sessions,
  downtime,
  onStart,
}: {
  machines: Machine[];
  sessions: MachineSession[];
  downtime: DowntimeRecord[];
  /** Leave out when the role may not start sessions. */
  onStart?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [machineId, setMachineId] = useState('');
  const [date, setDate] = useState(toDateInput());
  const [operator, setOperator] = useState('');
  const [order, setOrder] = useState('');

  const operators = useMemo(() => [...new Set(sessions.map((s) => s.operator))].sort(), [sessions]);
  const orders = useMemo(() => [...new Set(sessions.map((s) => s.orderId))].sort(), [sessions]);

  const rows = sessions.filter(
    (s) =>
      (!machineId || s.machineId === machineId) &&
      (!operator || s.operator === operator) &&
      (!order || s.orderId === order) &&
      (!date || isoToDateInput(s.startAt) === date),
  );
  const activeCount = [machineId, operator, order, date].filter(Boolean).length;
  const clear = () => {
    setMachineId('');
    setOperator('');
    setOrder('');
    setDate('');
  };

  const machineName = (id: string) => machines.find((m) => m.id === id)?.name ?? id;
  const totalHours = rows.reduce((sum, s) => sum + (sessionHours(s, downtime) ?? 0), 0);
  const totalDowntime = rows.reduce((sum, s) => sum + downtimeHours(s, downtime), 0);
  const active = rows.filter((s) => s.status === 'running').length;
  const time = (iso: string | null) => (iso ? formatTime(iso, locale) : '—');

  return (
    <>
      <StatTiles
        label={t('machines.tilesLabel')}
        tiles={[
          {
            id: 'hours',
            label: t('machines.tile.hours'),
            value: rows.length ? formatHours(totalHours) : '—',
            icon: 'clock',
            hint: t('machines.tile.hoursHint'),
          },
          {
            id: 'downtime',
            label: t('machines.tile.downtime'),
            value: rows.length ? formatHours(totalDowntime) : '—',
            icon: 'warning',
            tone: totalDowntime > 0 ? 'warn' : undefined,
            hint: t('machines.tile.downtimeHint'),
          },
          {
            id: 'running',
            label: t('machines.tile.running'),
            value: active,
            icon: 'check',
            tone: active > 0 ? 'ok' : undefined,
            hint: t('machines.tile.runningHint'),
          },
        ]}
      />

      <FilterBar
        activeCount={activeCount}
        onClear={activeCount ? clear : undefined}
        summary={t('machines.showing', { count: rows.length, total: sessions.length })}
      >
        <SelectField
          label={t('machines.col.machine')}
          value={machineId}
          onChange={(e) => setMachineId(e.target.value)}
          placeholder={t('common.all')}
          options={machines.map((m) => ({ value: m.id, label: m.name }))}
        />
        <TextField label={t('machines.filter.date')} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <SelectField
          label={t('machines.col.operator')}
          value={operator}
          onChange={(e) => setOperator(e.target.value)}
          placeholder={t('common.all')}
          options={operators.map((o) => ({ value: o, label: o }))}
        />
        <SelectField
          label={t('machines.col.order')}
          value={order}
          onChange={(e) => setOrder(e.target.value)}
          placeholder={t('common.all')}
          options={orders.map((o) => ({ value: o, label: o }))}
        />
      </FilterBar>

      <DataTable
        caption={t('machines.tab.sessions')}
        minWidth={820}
        empty={
          <EmptyState
            icon="clock"
            title={activeCount ? t('ui.noMatch') : t('machines.noSessions')}
            text={activeCount ? t('ui.noMatchHint') : t('machines.noSessionsHint')}
            action={
              activeCount ? (
                <Button variant="secondary" onClick={clear}>
                  {t('ui.clearFilters')}
                </Button>
              ) : onStart ? (
                <Button onClick={onStart}>{t('machines.startSession')}</Button>
              ) : undefined
            }
          />
        }
      >
        <thead>
          <tr>
            <th scope="col">{t('machines.col.machine')}</th>
            <th scope="col">{t('machines.col.operator')}</th>
            <th scope="col">{t('machines.col.order')}</th>
            <th scope="col">{t('machines.col.time')}</th>
            <th scope="col" className={tableStyles.num}>
              {t('machines.col.hours')}
            </th>
            <th scope="col" className={tableStyles.num}>
              {t('machines.col.downtime')}
            </th>
            <th scope="col">{t('machines.col.status')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const hours = sessionHours(s, downtime);
            return (
              <tr key={s.id}>
                <td>{machineName(s.machineId)}</td>
                <td>{s.operator}</td>
                <td className={tableStyles.mono}>{s.orderId}</td>
                <td>{`${time(s.startAt)} – ${time(s.endAt)}`}</td>
                <td className={tableStyles.num}>{hours === null ? '—' : formatHours(hours)}</td>
                <td className={tableStyles.num}>{formatHours(downtimeHours(s, downtime))}</td>
                <td>
                  <Badge tone={s.status === 'running' ? 'ok' : 'neutral'}>{t(`machines.session.${s.status}`)}</Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </DataTable>
    </>
  );
}
