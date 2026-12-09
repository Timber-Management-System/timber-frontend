'use client';

import { useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import type { DowntimeRecord, Machine, MachineSession } from '../types';
import { downtimeHours, formatHours, sessionHours } from '../utils/hours';
import { formatTime, isoToDateInput, toDateInput } from '../utils/format';
import { OPERATORS } from '../utils/options';
import styles from './machines.module.css';

type Props = {
  machines: Machine[];
  sessions: MachineSession[];
  downtime: DowntimeRecord[];
  onStart: () => void;
};

export function SessionsTab({ machines, sessions, downtime, onStart }: Props) {
  const [machineId, setMachineId] = useState<string>('all');
  const [date, setDate] = useState<string>(toDateInput());
  const [operator, setOperator] = useState<string>('all');

  const rows: MachineSession[] = sessions.filter(
    (s: MachineSession) =>
      (machineId === 'all' || s.machineId === machineId) &&
      (operator === 'all' || s.operator === operator) &&
      (!date || isoToDateInput(s.startAt) === date),
  );

  const machineName = (id: string): string =>
    machines.find((m: Machine) => m.id === id)?.name ?? id;

  const totalHours: number = rows.reduce(
    (sum: number, s: MachineSession) => sum + (sessionHours(s, downtime) ?? 0),
    0,
  );
  const totalDowntime: number = rows.reduce(
    (sum: number, s: MachineSession) => sum + downtimeHours(s, downtime),
    0,
  );
  const active: number = rows.filter(
    (s: MachineSession) => s.status === 'running',
  ).length;
  const empty: boolean = rows.length === 0;

  return (
    <>
      <div className={styles.filters}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="f-machine">Machine</label>
          <select id="f-machine" className={styles.input} value={machineId}
            onChange={(e) => setMachineId(e.target.value)}>
            <option value="all">All</option>
            {machines.map((m: Machine) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="f-date">Date</label>
          <input id="f-date" type="date" className={styles.input} value={date}
            onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="f-operator">Operator</label>
          <select id="f-operator" className={styles.input} value={operator}
            onChange={(e) => setOperator(e.target.value)}>
            <option value="all">All</option>
            {OPERATORS.map((o: string) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </div>
      </div>

      {empty ? (
        <div className={styles.empty}>
          <strong>No machine sessions yet.</strong>
          <span>Start a session when an operator begins work on a machine.</span>
          <Button onClick={onStart}>+ Start session</Button>
        </div>
      ) : (
        <div className={`${styles.card} ${styles.tableScroll}`}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Machine</th><th>Operator</th><th>Order</th><th>Start</th>
                <th>End</th><th>Hours</th><th>Downtime</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s: MachineSession) => {
                const hours = sessionHours(s, downtime);
                return (
                  <tr key={s.id}>
                    <td data-label="Machine">{machineName(s.machineId)}</td>
                    <td data-label="Operator">{s.operator}</td>
                    <td data-label="Order">{s.orderId}</td>
                    <td data-label="Start">{formatTime(s.startAt)}</td>
                    <td data-label="End">{formatTime(s.endAt)}</td>
                    <td data-label="Hours">
                      {hours === null ? <strong>running</strong> : hours.toFixed(1)}
                    </td>
                    <td data-label="Downtime">
                      {formatHours(downtimeHours(s, downtime))}
                    </td>
                    <td data-label="Status">
                      {s.status === 'running' ? <strong>Running</strong> : 'Completed'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className={styles.cards}>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Total machine hours</div>
          <p className={styles.cardValue}>{empty ? '—' : formatHours(totalHours)}</p>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Downtime</div>
          <p className={styles.cardValue}>{empty ? '—' : formatHours(totalDowntime)}</p>
        </div>
        <div className={styles.card}>
          <div className={styles.cardLabel}>Active machines</div>
          <p className={styles.cardValue}>{empty ? '—' : active}</p>
        </div>
      </div>
    </>
  );
}