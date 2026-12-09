'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import type { DowntimeRecord, MachineSession } from '../types';
import { stopSession } from '../api/machineApi';
import {
  downtimeHours,
  formatElapsed,
  formatHours,
  sessionHours,
} from '../utils/hours';
import { formatTime, isoToDateInput, toDateInput } from '../utils/format';
import styles from './machines.module.css';

type Props = {
  session: MachineSession;
  machineName: string;
  sessions: MachineSession[];
  downtime: DowntimeRecord[];
  onChanged: () => void;
  onReportDowntime: (machineId: string) => void;
};

export function RunningSessionCard({
  session,
  machineName,
  sessions,
  downtime,
  onChanged,
  onReportDowntime,
}: Props) {
  const [now, setNow] = useState<number>(() => Date.now());
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const elapsed: number = now - new Date(session.startAt).getTime();
  const today: string = toDateInput();
  const sameMachineToday: MachineSession[] = sessions.filter(
    (s: MachineSession) =>
      s.machineId === session.machineId && isoToDateInput(s.startAt) === today,
  );
  const runHours: number = sameMachineToday.reduce(
    (sum: number, s: MachineSession) => sum + (sessionHours(s, downtime) ?? 0),
    0,
  );
  const downHours: number = sameMachineToday.reduce(
    (sum: number, s: MachineSession) => sum + downtimeHours(s, downtime, now),
    0,
  );

  async function stop(): Promise<void> {
    setBusy(true);
    setError('');
    try {
      await stopSession(session.id);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not stop the session.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={`${styles.card} ${styles.running}`}>
      <div className={styles.runningHead}>
        <strong>{machineName}</strong>
        <span className={`${styles.pill} ${styles.pillOk}`}>Running</span>
      </div>
      <p className={styles.runningMeta}>
        Operator: {session.operator} · Order: {session.orderId} · Started{' '}
        {formatTime(session.startAt)}
      </p>

      <div>
        <div className={styles.label}>Elapsed time</div>
        <div className={styles.timer} aria-live="off">{formatElapsed(elapsed)}</div>
      </div>

      {error && <div className={styles.errorBanner}>{error}</div>}

      <div className={styles.runningActions}>
        <Button variant="danger" onClick={stop} disabled={busy}>STOP</Button>
        <Button variant="secondary" onClick={() => onReportDowntime(session.machineId)}>
          Report downtime
        </Button>
      </div>

      <p className={styles.hint}>
        Today: {formatHours(runHours)} run · {formatHours(downHours)} downtime
      </p>
    </section>
  );
}