'use client';

import { useCallback, useEffect, useState } from 'react';
import type { DowntimeRecord, Machine, MachineSession } from '../types';
import { getDowntime, getMachines, getSessions } from '../api/machineApi';

export function useMachineData() {
  const [machines, setMachines] = useState<Machine[]>([]);
  const [sessions, setSessions] = useState<MachineSession[]>([]);
  const [downtime, setDowntime] = useState<DowntimeRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const reload = useCallback(async (): Promise<void> => {
    const [m, s, d] = await Promise.all([
      getMachines(),
      getSessions(),
      getDowntime(),
    ]);
    setMachines(m);
    setSessions(s);
    setDowntime(d);
    setLoading(false);
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { machines, sessions, downtime, loading, reload };
}