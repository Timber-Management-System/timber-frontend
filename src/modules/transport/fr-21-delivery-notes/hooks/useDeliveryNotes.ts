'use client';

import { useEffect, useState } from 'react';

import { fetchDeliveryNote, fetchDeliveryNotes } from '../api/delivery-notes.api';
import type { DeliveryNote } from '../types/delivery-note.types';

/** Loads the list of delivery notes. */
export function useDeliveryNotes() {
  const [notes, setNotes] = useState<DeliveryNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    fetchDeliveryNotes()
      .then((res) => {
        if (!active) return;
        setNotes(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { notes, loading, error };
}

/** Loads one delivery note for the print preview (screen S-05.3). */
export function useDeliveryNote(noteNo: string) {
  const [note, setNote] = useState<DeliveryNote | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    fetchDeliveryNote(noteNo)
      .then((res) => {
        if (!active) return;
        setNote(res);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [noteNo]);

  return { note, loading, error };
}
