'use client';

/** FR-27 · Add a machine to the list. */
import { useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { ApiError } from '@/shared/lib/api-client';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { addMachine } from '../api/machineApi';
import type { MachineInput, MachineStatus } from '../types';

// TEMPORARY list. Machine types come from master data (FR-57).
const MACHINE_TYPES = ['Band saw', 'Re-saw', 'Edger', 'Crosscut', 'Planer', 'Other'];
const STATUSES: MachineStatus[] = ['active', 'under-maintenance'];

export function AddMachineDialog({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const t = useT();
  const [form, setForm] = useState<MachineInput>({ name: '', type: MACHINE_TYPES[0], status: 'active' });
  const [error, setError] = useState('');
  const [nameError, setNameError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!form.name.trim()) {
      setNameError(t('machines.error.nameRequired'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      await addMachine(form);
      onAdded();
      onClose();
    } catch (e) {
      setError(
        e instanceof ApiError && e.serverMessage
          ? e.serverMessage
          : t(e instanceof Error && e.message.startsWith('machines.') ? e.message : 'machines.error.add'),
      );
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={t('machines.addMachine')}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button onClick={submit} loading={busy}>
            {t('machines.addMachine')}
          </Button>
        </>
      }
    >
      {error && <Callout tone="crit">{error}</Callout>}
      <TextField
        label={t('machines.field.name')}
        value={form.name}
        placeholder={t('machines.field.namePlaceholder')}
        onChange={(e) => {
          setForm({ ...form, name: e.target.value });
          setNameError('');
        }}
        error={nameError || undefined}
        required
        autoFocus
      />
      <SelectField
        label={t('machines.col.type')}
        value={form.type}
        onChange={(e) => setForm({ ...form, type: e.target.value })}
        options={MACHINE_TYPES.map((x) => ({ value: x, label: x }))}
      />
      <SelectField
        label={t('machines.col.status')}
        value={form.status}
        onChange={(e) => setForm({ ...form, status: e.target.value as MachineStatus })}
        options={STATUSES.map((s) => ({ value: s, label: t(`machines.status.${s}`) }))}
      />
    </Dialog>
  );
}
