'use client';

import { useCallback, useEffect, useState } from 'react';
import type { DowntimeRecord, Machine, MachineSession } from '../types';
import { getDowntime, getMachines, getSessions } from '../api/machineApi';

type Data = {
  machines: Machine[];
  sessions: MachineSession[];
  downtime: DowntimeRecord[];
};

async function fetchAll(): Promise<Data> {
  const [machines, sessions, downtime] = await Promise.all([
    getMachines(),
    getSessions(),
    getDowntime(),
  ]);
  return { machines, sessions, downtime };
}

export function useMachineData() {
  const [data, setData] = useState<Data | null>(null);

  // Used by the screens after they change something.
  const reload = useCallback(async (): Promise<void> => {
    setData(await fetchAll());
  }, []);

  // First load. State is set only after the data arrives, not inside the effect body.
  useEffect(() => {
    let active = true;
    void fetchAll().then((result: Data) => {
      if (active) setData(result);
    });
    return () => {
      active = false;
    };
  }, []);

  return {
    machines: data?.machines ?? [],
    sessions: data?.sessions ?? [],
    downtime: data?.downtime ?? [],
    loading: data === null,
    reload,
  };
}