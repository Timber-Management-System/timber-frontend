'use client';

import { useEffect, useState } from 'react';
import type { ProtectedSpecies } from '../types/species';
import { addSpecies, getSpecies, removeSpecies } from '../api/species';

export function useSpecies() {
  const [species, setSpecies] = useState<ProtectedSpecies[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getSpecies().then((data) => {
      if (active) {
        setSpecies([...data]);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function refresh() {
    const data = await getSpecies();
    setSpecies([...data]);
  }

  async function add(name: string, reason: string): Promise<boolean> {
    try {
      setError(null);
      await addSpecies(name, reason);
      await refresh();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
      return false;
    }
  }

  async function remove(id: number) {
    try {
      setError(null);
      await removeSpecies(id);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    }
  }

  return { species, loading, error, add, remove };
}