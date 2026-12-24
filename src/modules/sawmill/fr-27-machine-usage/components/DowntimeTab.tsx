'use client';

/** FR-27 · Log why a machine stopped, and see its recent downtime. */
import { useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { formatDate } from '@/shared/lib/format';
import { ApiError } from '@/shared/lib/api-client';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { logDowntime } from '../api/machineApi';
import { hasErrors, validateDowntime } from '../schemas/validate';
import type { DowntimeInput, DowntimeReason, DowntimeRecord, Machine } from '../types';
import { formatHours, recordHours } from '../utils/hours';
import { REASONS, reasonKey } from '../utils/options';

import styles from './machines.module.css';

type FormState = {
  machineId: string;
  reason: DowntimeReason;
  planned: boolean;
  /** datetime-local values */
  startAt: string;
  endAt: string;
  notes: string;
};

function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

const toIso = (value: string) => (value ? new Date(value).toISOString() : '');

function freshForm(machineId: string): FormState {
  const now = new Date();
  return {
    machineId,
    reason: 'blade-change',
    planned: false,
    startAt: toLocalInput(new Date(now.getTime() - 30 * 60 * 1000)),
    endAt: toLocalInput(now),
    notes: '',
  };
}

export function DowntimeTab({
  machines,
  downtime,
  canLog,
  onSaved,
  initialMachineId,
}: {
  machines: Machine[];
  downtime: DowntimeRecord[];
  canLog: boolean;
  onSaved: () => void;
  initialMachineId?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const [form, setForm] = useState<FormState>(() => freshForm(initialMachineId ?? machines[0]?.id ?? ''));
  const [notice, setNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);

  const input: DowntimeInput = {
    machineId: form.machineId,
    reason: form.reason,
    planned: form.planned,
    startAt: toIso(form.startAt),
    endAt: toIso(form.endAt),
    notes: form.notes,
  };
  const errors = validateDowntime(input);
  const fieldError = (k: string) => (touched && errors.fields[k] ? t(errors.fields[k]) : undefined);

  const machine = machines.find((m) => m.id === form.machineId);
  const recent = downtime
    .filter((d) => d.machineId === form.machineId)
    .sort((a, b) => new Date(b.startAt).getTime() - new Date(a.startAt).getTime())
    .slice(0, 5);

  function change(patch: Partial<FormState>) {
    setForm({ ...form, ...patch });
    setNotice('');
    setSaveError('');
  }

  async function save() {
    setTouched(true);
    if (hasErrors(errors)) return;
    setBusy(true);
    try {
      await logDowntime(input);
      onSaved();
      setForm(freshForm(form.machineId));
      setTouched(false);
      setNotice(t('machines.downtimeSaved'));
    } catch (e) {
      setSaveError(
        e instanceof ApiError && e.serverMessage
          ? e.serverMessage
          : t(e instanceof Error && e.message.startsWith('machines.') ? e.message : 'machines.error.save'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.downtimeLayout}>
      {canLog ? (
        <Card title={t('machines.logDowntime')} icon="warning">
          <div className={styles.formStack}>
            {saveError && <Callout tone="crit">{saveError}</Callout>}
            {notice && <Callout tone="ok">{notice}</Callout>}
            <div className={styles.formGrid}>
              <SelectField
                label={t('machines.col.machine')}
                value={form.machineId}
                onChange={(e) => change({ machineId: e.target.value })}
                options={machines.map((m) => ({ value: m.id, label: m.name }))}
                error={fieldError('machineId')}
                required
              />
              <SelectField
                label={t('machines.field.reason')}
                value={form.reason}
                onChange={(e) => change({ reason: e.target.value as DowntimeReason })}
                options={REASONS.map((r) => ({ value: r, label: t(reasonKey(r)) }))}
                error={fieldError('reason')}
                required
              />
              <div className={styles.formFull}>
                <Checkbox
                  label={t('machines.field.planned')}
                  description={t('machines.field.plannedHint')}
                  checked={form.planned}
                  onChange={(e) => change({ planned: e.target.checked })}
                />
              </div>
              <TextField
                label={t('machines.field.start')}
                type="datetime-local"
                value={form.startAt}
                onChange={(e) => change({ startAt: e.target.value })}
                error={fieldError('startAt')}
                required
              />
              <TextField
                label={t('machines.field.end')}
                type="datetime-local"
                value={form.endAt}
                onChange={(e) => change({ endAt: e.target.value })}
                error={fieldError('endAt')}
                required
              />
              <div className={styles.formFull}>
                <TextAreaField
                  label={t('machines.field.notes')}
                  value={form.notes}
                  onChange={(e) => change({ notes: e.target.value })}
                  rows={3}
                />
              </div>
            </div>
            <div className={styles.actions}>
              <Button variant="secondary" onClick={() => setForm(freshForm(form.machineId))} disabled={busy}>
                {t('machines.reset')}
              </Button>
              <Button onClick={save} loading={busy}>
                {t('machines.saveDowntime')}
              </Button>
            </div>
          </div>
        </Card>
      ) : (
        <Callout tone="info">{t('machines.readOnly')}</Callout>
      )}

      <Card title={t('machines.recentDowntime', { name: machine?.name ?? '' })} icon="clock">
        {recent.length === 0 ? (
          <p className={styles.hint}>{t('machines.noDowntime')}</p>
        ) : (
          <ul className={styles.recentList}>
            {recent.map((d) => (
              <li key={d.id} className={styles.recentItem}>
                <div>
                  <strong>{t(reasonKey(d.reason))}</strong>
                  <p className={styles.hint}>
                    {t(d.planned ? 'machines.planned' : 'machines.unplanned')} · {formatDate(d.startAt, locale)}
                  </p>
                  {d.notes && <p className={styles.hint}>{d.notes}</p>}
                </div>
                <strong>{formatHours(recordHours(d))}</strong>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
