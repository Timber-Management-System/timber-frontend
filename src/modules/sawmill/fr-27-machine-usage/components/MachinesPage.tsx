'use client';

import { useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import type { Machine, MachineSession } from '../types';
import { useMachineData } from '../hooks/useMachineData';
import { AddMachineDialog } from './AddMachineDialog';
import { DowntimeTab } from './DowntimeTab';
import { MachinesTab } from './MachinesTab';
import { RunningSessionCard } from './RunningSessionCard';
import { SessionsTab } from './SessionsTab';
import { StartSessionDialog } from './StartSessionDialog';
import styles from './machines.module.css';

type Tab = 'sessions' | 'downtime' | 'machines';

const TABS: { key: Tab; label: string }[] = [
  { key: 'sessions', label: 'Sessions' },
  { key: 'downtime', label: 'Downtime' },
  { key: 'machines', label: 'Machines' },
];

export function MachinesPage() {
  const { machines, sessions, downtime, loading, reload } = useMachineData();
  const [tab, setTab] = useState<Tab>('sessions');
  const [startOpen, setStartOpen] = useState<boolean>(false);
  const [addOpen, setAddOpen] = useState<boolean>(false);
  const [downtimeMachineId, setDowntimeMachineId] = useState<string>('');

  if (loading) return <p>Loading…</p>;

  const running: MachineSession[] = sessions.filter(
    (s: MachineSession) => s.status === 'running',
  );
  const machineName = (id: string): string =>
    machines.find((m: Machine) => m.id === id)?.name ?? id;

  function reportDowntime(machineId: string): void {
    setDowntimeMachineId(machineId);
    setTab('downtime');
  }

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Machines: Usage and Downtime</h1>
        {tab === 'sessions' && (
          <Button onClick={() => setStartOpen(true)}>+ Start session</Button>
        )}
        {tab === 'machines' && (
          <Button onClick={() => setAddOpen(true)}>+ Add machine</Button>
        )}
      </div>

      <div className={styles.tabs} role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={`${styles.tab} ${tab === t.key ? styles.tabActive : ''}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {startOpen && (
        <StartSessionDialog
          machines={machines}
          onClose={() => setStartOpen(false)}
          onStarted={() => void reload()}
        />
      )}
      {addOpen && (
        <AddMachineDialog
          onClose={() => setAddOpen(false)}
          onAdded={() => void reload()}
        />
      )}

      {tab === 'sessions' && (
        <>
          {running.map((s: MachineSession) => (
            <RunningSessionCard
              key={s.id}
              session={s}
              machineName={machineName(s.machineId)}
              sessions={sessions}
              downtime={downtime}
              onChanged={() => void reload()}
              onReportDowntime={reportDowntime}
            />
          ))}
          <SessionsTab
            machines={machines}
            sessions={sessions}
            downtime={downtime}
            onStart={() => setStartOpen(true)}
          />
        </>
      )}

      {tab === 'downtime' && (
        <DowntimeTab
          key={downtimeMachineId}
          machines={machines}
          downtime={downtime}
          onSaved={() => void reload()}
          initialMachineId={downtimeMachineId || undefined}
        />
      )}

      {tab === 'machines' && <MachinesTab machines={machines} />}
    </div>
  );
}