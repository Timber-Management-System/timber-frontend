'use client';

/**
 * FR-27 · Machine usage and downtime. Sessions (who ran which machine for which FR-25 order),
 * downtime (why a machine stopped) and the machine list. Hours = run time − downtime inside it.
 * The open tab is in the address (?tab=…), so links and the Back button work.
 */
import { useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { Tabs } from '@/shared/components/ui/Tabs';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useMachineData } from '../hooks/useMachineData';

import { AddMachineDialog } from './AddMachineDialog';
import { DowntimeTab } from './DowntimeTab';
import styles from './machines.module.css';
import { MachinesTab } from './MachinesTab';
import { RunningSessionCard } from './RunningSessionCard';
import { SessionsTab } from './SessionsTab';
import { StartSessionDialog } from './StartSessionDialog';

type Tab = 'sessions' | 'downtime' | 'machines';
const TABS: Tab[] = ['sessions', 'downtime', 'machines'];

export function MachinesPage() {
  const t = useT();
  const canCreate = usePermission('production', 'C');
  const canUpdate = usePermission('production', 'U');
  const { machines, sessions, downtime, operators, orders, loading, reload } = useMachineData();
  const [tabParam, setTabParam] = useUrlParam('tab');
  const tab: Tab = TABS.includes(tabParam as Tab) ? (tabParam as Tab) : 'sessions';
  const [startOpen, setStartOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [downtimeMachineId, setDowntimeMachineId] = useState('');

  const running = sessions.filter((s) => s.status === 'running');
  const machineName = (id: string) => machines.find((m) => m.id === id)?.name ?? id;

  function reportDowntime(machineId: string) {
    setDowntimeMachineId(machineId);
    setTabParam('downtime');
  }

  return (
    <PageBody>
      <PageHeader
        title={t('machines.title')}
        description={t('machines.description')}
        actions={
          tab === 'sessions' && canCreate ? (
            <Button leftIcon={<Icon name="plus" />} onClick={() => setStartOpen(true)}>
              {t('machines.startSession')}
            </Button>
          ) : tab === 'machines' && canCreate ? (
            <Button leftIcon={<Icon name="plus" />} onClick={() => setAddOpen(true)}>
              {t('machines.addMachine')}
            </Button>
          ) : undefined
        }
      />

      <Tabs
        label={t('machines.tabsLabel')}
        tabs={TABS.map((id) => ({
          id,
          label: t(`machines.tab.${id}`),
          count: id === 'sessions' ? running.length || undefined : undefined,
        }))}
        value={tab}
        onChange={(id) => setTabParam(id === 'sessions' ? null : id, { replace: true })}
      />

      {loading ? (
        <p className={styles.hint}>{t('common.loading')}</p>
      ) : (
        <div className={styles.tabBody}>
          {tab === 'sessions' && (
            <>
              {running.map((s) => (
                <RunningSessionCard
                  key={s.id}
                  session={s}
                  machineName={machineName(s.machineId)}
                  sessions={sessions}
                  downtime={downtime}
                  canStop={canUpdate}
                  onChanged={() => void reload()}
                  onReportDowntime={reportDowntime}
                />
              ))}
              <SessionsTab
                machines={machines}
                sessions={sessions}
                downtime={downtime}
                onStart={canCreate ? () => setStartOpen(true) : undefined}
              />
            </>
          )}
          {tab === 'downtime' && (
            <DowntimeTab
              key={downtimeMachineId}
              machines={machines}
              downtime={downtime}
              canLog={canCreate}
              onSaved={() => void reload()}
              initialMachineId={downtimeMachineId || undefined}
            />
          )}
          {tab === 'machines' && <MachinesTab machines={machines} />}
        </div>
      )}

      {startOpen && (
        <StartSessionDialog
          machines={machines}
          sessions={sessions}
          operators={operators}
          orders={orders}
          onClose={() => setStartOpen(false)}
          onStarted={() => void reload()}
        />
      )}
      {addOpen && <AddMachineDialog onClose={() => setAddOpen(false)} onAdded={() => void reload()} />}
    </PageBody>
  );
}
