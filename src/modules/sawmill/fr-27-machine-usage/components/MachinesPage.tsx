'use client';

import { useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import { useMachineData } from '../hooks/useMachineData';
import { SessionsTab } from './SessionsTab';
import { StartSessionDialog } from './StartSessionDialog';
import { DowntimeTab } from './DowntimeTab';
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

  if (loading) return <p>Loading…</p>;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1 className={styles.title}>Machines: Usage and Downtime</h1>
        {tab === 'sessions' && (
          <Button onClick={() => setStartOpen(true)}>+ Start session</Button>
        )}
        {tab === 'machines' && <Button>+ Add machine</Button>}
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

      {tab === 'sessions' && (
        <SessionsTab
          machines={machines}
          sessions={sessions}
          downtime={downtime}
          onStart={() => setStartOpen(true)}
        />
      )}
      {tab === 'downtime' && (
        <DowntimeTab
          machines={machines}
          downtime={downtime}
          onSaved={() => void reload()}
        />
      )}
      
      {tab === 'machines' && (
        <p className={styles.hint}>Machines tab comes in step 10.</p>
      )}
    </div>
  );
}