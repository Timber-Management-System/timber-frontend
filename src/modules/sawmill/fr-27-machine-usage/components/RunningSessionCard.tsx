'use client';

/** FR-27 · A machine that is running now: live timer, Stop and Report downtime. */
import { useEffect, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Icon } from '@/shared/components/ui/Icon';
import { formatTime } from '@/shared/lib/format';
import { ApiError } from '@/shared/lib/api-client';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { stopSession } from '../api/machineApi';
import type { DowntimeRecord, MachineSession } from '../types';
import { isoToDateInput, toDateInput } from '../utils/format';
import { downtimeHours, formatElapsed, formatHours, sessionHours } from '../utils/hours';

import styles from './machines.module.css';

export function RunningSessionCard({
  session,
  machineName,
  sessions,
  downtime,
  canStop,
  onChanged,
  onReportDowntime,
}: {
  session: MachineSession;
  machineName: string;
  sessions: MachineSession[];
  downtime: DowntimeRecord[];
  canStop: boolean;
  onChanged: () => void;
  onReportDowntime: (machineId: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const elapsed = now - new Date(session.startAt).getTime();
  const today = toDateInput();
  const sameMachineToday = sessions.filter(
    (s) => s.machineId === session.machineId && isoToDateInput(s.startAt) === today,
  );
  const runHours = sameMachineToday.reduce((sum, s) => sum + (sessionHours(s, downtime) ?? 0), 0);
  const downHours = sameMachineToday.reduce((sum, s) => sum + downtimeHours(s, downtime, now), 0);

  async function stop() {
    setBusy(true);
    setError('');
    try {
      await stopSession(session.id);
      onChanged();
    } catch (e) {
      setError(
        e instanceof ApiError && e.serverMessage
          ? e.serverMessage
          : t(e instanceof Error && e.message.startsWith('machines.') ? e.message : 'machines.error.stop'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.running} aria-label={t('machines.runningOn', { name: machineName })}>
      <div className={styles.runningHead}>
        <strong>{machineName}</strong>
        <Badge tone="ok">{t('machines.session.running')}</Badge>
      </div>
      <p className={styles.hint}>
        {t('machines.runningMeta', {
          operator: session.operator,
          order: session.orderId,
          time: formatTime(session.startAt, locale),
        })}
      </p>
      <div>
        <div className={styles.hint}>{t('machines.elapsed')}</div>
        <div className={styles.timer} aria-live="off">
          {formatElapsed(elapsed)}
        </div>
      </div>
      {error && <Callout tone="crit">{error}</Callout>}
      <div className={styles.runningActions}>
        {canStop && (
          <Button variant="danger" onClick={stop} loading={busy}>
            {t('machines.stop')}
          </Button>
        )}
        <Button variant="secondary" leftIcon={<Icon name="warning" />} onClick={() => onReportDowntime(session.machineId)}>
          {t('machines.reportDowntime')}
        </Button>
      </div>
      <p className={styles.hint}>
        {t('machines.today', { run: formatHours(runHours), down: formatHours(downHours) })}
      </p>
    </section>
  );
}
