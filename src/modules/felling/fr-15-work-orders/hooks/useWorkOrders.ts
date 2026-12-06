'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  createWorkOrder,
  getWorkOrders,
  updateWorkOrder,
} from '../api/work-orders.api';

import type {
  FellingWorkOrder,
  FellingWorkOrderCreateInput,
} from '../types/work-orders.types';

export function useWorkOrders() {
  const [items, setItems] = useState<FellingWorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadWorkOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getWorkOrders();
      setItems(data);
    } catch {
      setError('Unable to load work orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
  let cancelled = false;

  async function fetchInitialWorkOrders() {
    try {
      const data = await getWorkOrders();

      if (!cancelled) {
        setItems(data);
      }
    } catch {
      if (!cancelled) {
        setError('Unable to load work orders.');
      }
    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }
  }

  void fetchInitialWorkOrders();

  return () => {
    cancelled = true;
  };
}, []);

  const addWorkOrder = async (data: FellingWorkOrderCreateInput) => {
    const created = await createWorkOrder(data);
    setItems((current) => [...current, created]);
    return created;
  };

  const editWorkOrder = async (
    id: string,
    data: FellingWorkOrderCreateInput,
  ) => {
    const updated = await updateWorkOrder(id, data);

    setItems((current) =>
      current.map((item) => (item.id === id ? updated : item)),
    );

    return updated;
  };

  return {
    items,
    loading,
    error,
    addWorkOrder,
    editWorkOrder,
    refresh: loadWorkOrders,
  };
}