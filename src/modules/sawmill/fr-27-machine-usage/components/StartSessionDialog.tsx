'use client';

/** FR-27 · Start a machine session for an FR-25 processing order. The start time is now. */
import { useMemo, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { startSession } from '../api/machineApi';
import { hasErrors, validateSession } from '../schemas/validate';
import type { Machine, MachineSession, SessionInput } from '../types';
import { activeOrders, operators } from '../utils/options';

export function StartSessionDialog({
  machines,
  sessions,
  onClose,
  onStarted,
}: {
  machines: Machine[];
  sessions: MachineSession[];
  onClose: () => void;
  onStarted: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const busyIds = new Set(sessions.filter((s) => s.status === 'running').map((s) => s.machineId));
  const firstFree = machines.find((m) => m.status === 'active' && !busyIds.has(m.id));
  const orderList = useMemo(() => activeOrders(), []);
  const operatorList = useMemo(() => operators(sessions.map((s) => s.operator)), [sessions]);
  const [form, setForm] = useState<SessionInput>({
    machineId: firstFree?.id ?? '',
    operator: '',
    orderId: orderList[0] ?? '',
  });
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const errors = validateSession(form, machines, sessions);
  const fieldError = (k: string) => (touched && errors.fields[k] ? t(errors.fields[k]) : undefined);
  const [startedAt] = useState(() => new Date().toISOString());

  async function submit() {
    setTouched(true);
    if (hasErrors(errors)) return;
    setBusy(true);
    setError('');
    try {
      await startSession(form);
      onStarted();
      onClose();
    } catch (e) {
      setError(t(e instanceof Error && e.message.startsWith('machines.') ? e.message : 'machines.error.start'));
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={t('machines.startTitle')}
      description={t('machines.startDescription', { time: formatDateTime(startedAt, locale) })}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} loading={busy}>
            {t('machines.startSession')}
          </Button>
        </>
      }
    >
      {error && <Callout tone="crit">{error}</Callout>}
      <SelectField
        label={t('machines.col.machine')}
        value={form.machineId}
        onChange={(e) => setForm({ ...form, machineId: e.target.value })}
        placeholder={t('common.select')}
        options={machines.map((m) => ({
          value: m.id,
          label:
            m.status === 'under-maintenance'
              ? t('machines.optionMaintenance', { name: m.name })
              : busyIds.has(m.id)
                ? t('machines.optionRunning', { name: m.name })
                : m.name,
        }))}
        error={fieldError('machineId')}
        required
      />
      <SelectField
        label={t('machines.col.operator')}
        value={form.operator}
        onChange={(e) => setForm({ ...form, operator: e.target.value })}
        placeholder={t('common.select')}
        options={operatorList.map((o) => ({ value: o, label: o }))}
        error={fieldError('operator')}
        required
      />
      <SelectField
        label={t('machines.orderField')}
        value={form.orderId}
        onChange={(e) => setForm({ ...form, orderId: e.target.value })}
        placeholder={t('common.select')}
        options={orderList.map((o) => ({ value: o, label: o }))}
        error={fieldError('orderId')}
        hint={orderList.length === 0 ? t('machines.noOrders') : undefined}
        required
      />
    </Dialog>
  );
}
