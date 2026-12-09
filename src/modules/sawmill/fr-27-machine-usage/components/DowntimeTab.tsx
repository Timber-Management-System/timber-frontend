'use client';

import { useState } from 'react';
import { Button } from '@/shared/components/ui/Button';
import type {
  DowntimeInput,
  DowntimeReason,
  DowntimeRecord,
  Machine,
} from '../types';
import { logDowntime } from '../api/machineApi';
import { hasErrors, validateDowntime } from '../schemas/validate';
import { formatHours, recordHours } from '../utils/hours';
import { REASON_LABELS } from '../utils/options';
import styles from './machines.module.css';

type Props = {
  machines: Machine[];
  downtime: DowntimeRecord[];
  onSaved: () => void;
  initialMachineId?: string;
};

type FormState = {
  machineId: string;
  reason: DowntimeReason;
  planned: boolean;
  startAt: string; // datetime-local value
  endAt: string; // datetime-local value
  notes: string;
};

const REASONS = Object.keys(REASON_LABELS) as DowntimeReason[];

function toLocalInput(d: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function toIso(value: string): string {
  return value ? new Date(value).toISOString() : '';
}

function freshForm(machineId: string): FormState {
  const now = new Date();
  const before = new Date(now.getTime() - 30 * 60 * 1000);
  return {
    machineId,
    reason: 'blade-change',
    planned: false,
    startAt: toLocalInput(before),
    endAt: toLocalInput(now),
    notes: '',
  };
}

export function DowntimeTab({ machines, downtime, onSaved, initialMachineId }: Props) {
  const [form, setForm] = useState<FormState>(
    freshForm(initialMachineId ?? machines[0]?.id ?? ''),
  );
  
  const [notice, setNotice] = useState<string>('');
  const [saveError, setSaveError] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  const input: DowntimeInput = {
    machineId: form.machineId,
    reason: form.reason,
    planned: form.planned,
    startAt: toIso(form.startAt),
    endAt: toIso(form.endAt),
    notes: form.notes,
  };
  const errors = validateDowntime(input);
  const invalid: boolean = hasErrors(errors);

  const machine: Machine | undefined = machines.find(
    (m: Machine) => m.id === form.machineId,
  );
  const recent: DowntimeRecord[] = downtime
    .filter((d: DowntimeRecord) => d.machineId === form.machineId)
    .sort(
      (a: DowntimeRecord, b: DowntimeRecord) =>
        new Date(b.startAt).getTime() - new Date(a.startAt).getTime(),
    )
    .slice(0, 5);

  function change(patch: Partial<FormState>): void {
    setForm({ ...form, ...patch });
    setNotice('');
    setSaveError('');
  }

  async function save(): Promise<void> {
    if (invalid) return;
    setBusy(true);
    try {
      await logDowntime(input);
      onSaved();
      setForm(freshForm(form.machineId));
      setNotice('Downtime saved.');
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {errors.banner && (
        <div className={styles.errorBanner}>Error: {errors.banner}</div>
      )}
      {saveError && <div className={styles.errorBanner}>{saveError}</div>}
      {notice && <div className={styles.okBanner}>{notice}</div>}

      <div className={styles.downtimeLayout}>
        <section className={styles.card}>
          <h2 className={styles.sectionTitle}>LOG DOWNTIME</h2>

          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="dt-machine">Machine</label>
              <select id="dt-machine" className={styles.input} value={form.machineId}
                onChange={(e) => change({ machineId: e.target.value })}>
                {machines.map((m: Machine) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="dt-reason">Reason</label>
              <select id="dt-reason" className={styles.input} value={form.reason}
                onChange={(e) => change({ reason: e.target.value as DowntimeReason })}>
                {REASONS.map((r: DowntimeReason) => (
                  <option key={r} value={r}>{REASON_LABELS[r]}</option>
                ))}
              </select>
            </div>

            <label className={`${styles.check} ${styles.formFull}`}>
              <input type="checkbox" checked={form.planned}
                onChange={(e) => change({ planned: e.target.checked })} />
              Planned downtime
            </label>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="dt-start">Start</label>
              <input id="dt-start" type="datetime-local" className={styles.input}
                value={form.startAt}
                onChange={(e) => change({ startAt: e.target.value })} />
              {errors.fields.startAt && (
                <p className={styles.fieldError}>{errors.fields.startAt}</p>
              )}
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="dt-end">End</label>
              <input id="dt-end" type="datetime-local"
                className={`${styles.input} ${errors.fields.endAt ? styles.inputBad : ''}`}
                value={form.endAt}
                onChange={(e) => change({ endAt: e.target.value })} />
              {errors.fields.endAt && (
                <p className={styles.fieldError}>{errors.fields.endAt}</p>
              )}
            </div>

            <div className={`${styles.field} ${styles.formFull}`}>
              <label className={styles.label} htmlFor="dt-notes">Notes (optional)</label>
              <textarea id="dt-notes" className={`${styles.input} ${styles.textarea}`}
                value={form.notes}
                onChange={(e) => change({ notes: e.target.value })} />
            </div>
          </div>

          <div className={styles.actions}>
            <Button variant="secondary" onClick={() => setForm(freshForm(form.machineId))}>
              Cancel
            </Button>
            <Button onClick={save} disabled={invalid || busy}>Save</Button>
          </div>
        </section>

        <section className={styles.card}>
          <h2 className={styles.sectionTitle}>
            RECENT DOWNTIME: {(machine?.name ?? '').toUpperCase()}
          </h2>
          {recent.length === 0 ? (
            <p className={styles.hint}>No downtime recorded for this machine.</p>
          ) : (
            recent.map((d: DowntimeRecord) => (
              <div key={d.id} className={styles.recentItem}>
                <div>
                  <strong>{REASON_LABELS[d.reason]}</strong>
                  <p className={styles.hint}>
                    {d.planned ? 'Planned' : 'Unplanned'} ·{' '}
                    {new Date(d.startAt).toLocaleDateString('en-GB', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                </div>
                <strong>{formatHours(recordHours(d))}</strong>
              </div>
            ))
          )}
        </section>
      </div>
    </>
  );
}