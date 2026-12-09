'use client';

import { useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import type { MachineInput, MachineStatus } from '../types';
import { addMachine } from '../api/machineApi';
import styles from './machines.module.css';

// TEMPORARY list. Machine types come from master data (FR-57).
const MACHINE_TYPES: string[] = [
  'Band saw',
  'Re-saw',
  'Edger',
  'Crosscut',
  'Planer',
  'Other',
];

type Props = {
  onClose: () => void;
  onAdded: () => void;
};

export function AddMachineDialog({ onClose, onAdded }: Props) {
  const [form, setForm] = useState<MachineInput>({
    name: '',
    type: MACHINE_TYPES[0],
    status: 'active',
  });
  const [error, setError] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  async function submit(): Promise<void> {
    setBusy(true);
    setError('');
    try {
      await addMachine(form);
      onAdded();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add the machine.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true">
      <div className={styles.dialog}>
        <h2 className={styles.dialogTitle}>Add machine</h2>

        {error && <div className={styles.errorBanner}>{error}</div>}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="am-name">Machine name</label>
          <input id="am-name" className={styles.input} value={form.name}
            placeholder="Band Saw 2"
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="am-type">Type</label>
          <select id="am-type" className={styles.input} value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {MACHINE_TYPES.map((t: string) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="am-status">Status</label>
          <select id="am-status" className={styles.input} value={form.status}
            onChange={(e) =>
              setForm({ ...form, status: e.target.value as MachineStatus })
            }>
            <option value="active">Active</option>
            <option value="under-maintenance">Under maintenance</option>
          </select>
        </div>

        <div className={styles.actions}>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>Add machine</Button>
        </div>
      </div>
    </div>
  );
}