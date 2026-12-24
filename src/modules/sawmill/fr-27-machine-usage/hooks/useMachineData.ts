'use client';

import { useCallback, useEffect, useState } from 'react';
import { getMachineData, type MachineData } from '../api/machineApi';

export function useMachineData() {
  const [data, setData] = useState<MachineData | null>(null);

  // Used by the screens after they change something.
  const reload = useCallback(async (): Promise<void> => {
    setData(await getMachineData());
  }, []);

  // First load. State is set only after the data arrives, not inside the effect body.
  useEffect(() => {
    let active = true;
    void getMachineData()
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) setData({ machines: [], sessions: [], downtime: [], operators: [], orders: [] });
      });
    return () => {
      active = false;
    };
  }, []);

  return {
    machines: data?.machines ?? [],
    sessions: data?.sessions ?? [],
    downtime: data?.downtime ?? [],
    operators: data?.operators ?? [],
    orders: data?.orders ?? [],
    loading: data === null,
    reload,
  };
}