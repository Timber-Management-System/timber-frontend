'use client';

import { useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import type { Machine, SessionInput } from '../types';
import { startSession } from '../api/machineApi';
import { OPERATORS, ORDERS } from '../utils/options';
import styles from './machines.module.css';

type Props = {
  machines: Machine[];
  onClose: () => void;
  onStarted: () => void;
};

function nowLabel(): string {
  return new Date().toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function StartSessionDialog({ machines, onClose, onStarted }: Props) {
  const firstFree: Machine | undefined = machines.find(
    (m: Machine) => m.status === 'active',
  );
  const [form, setForm] = useState<SessionInput>({
    machineId: firstFree?.id ?? '',
    operator: OPERATORS[0],
    orderId: ORDERS[0],
  });
  const [error, setError] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  async function submit(): Promise<void> {
    setBusy(true);
    setError('');
    try {
      await startSession(form);
      onStarted();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start the session.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true">
      <div className={styles.dialog}>
        <h2 className={styles.dialogTitle}>Start machine session</h2>

        {error && <div className={styles.errorBanner}>{error}</div>}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ss-machine">Machine</label>
          <select id="ss-machine" className={styles.input} value={form.machineId}
            onChange={(e) => setForm({ ...form, machineId: e.target.value })}>
            {machines.map((m: Machine) => (
              <option key={m.id} value={m.id}>
                {m.name}
                {m.status === 'under-maintenance' ? ' (under maintenance)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ss-operator">Operator</label>
          <select id="ss-operator" className={styles.input} value={form.operator}
            onChange={(e) => setForm({ ...form, operator: e.target.value })}>
            {OPERATORS.map((o: string) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ss-order">Production order (FR-25)</label>
          <select id="ss-order" className={styles.input} value={form.orderId}
            onChange={(e) => setForm({ ...form, orderId: e.target.value })}>
            {ORDERS.map((o: string) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="ss-start">Start time (auto)</label>
          <input id="ss-start" className={styles.input} value={nowLabel()} readOnly />
        </div>

        <div className={styles.actions}>
          <Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button onClick={submit} disabled={busy}>Start session</Button>
        </div>
      </div>
    </div>
  );
}