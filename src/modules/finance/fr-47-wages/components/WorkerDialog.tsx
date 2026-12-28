'use client';

/**
 * FR-47 · Add a worker: who is paid, which crew they belong to and their agreed rates.
 * The rates are copied into each wage record, so changing them later does not alter history.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { addWorker, wagesErrorKey } from '../api/wages.api';
import type { Worker } from '../types/wages.types';
import { CREWS, type Crew } from '../utils/wages';

import styles from './Wages.module.css';

const isRate = (value: string) => value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0;

export function WorkerDialog({ onClose, onSaved }: { onClose: () => void; onSaved: (worker: Worker) => void }) {
  const t = useT();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [crew, setCrew] = useState<Crew>(CREWS[0]);
  const [site, setSite] = useState('');
  const [dailyRate, setDailyRate] = useState('');
  const [otRate, setOtRate] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const ready = Boolean(code.trim() && name.trim()) && isRate(dailyRate) && isRate(otRate);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    setSaving(true);
    setSaveError('');
    try {
      const saved = await addWorker({
        id: code.trim(),
        name: name.trim(),
        crew,
        site: site.trim(),
        dailyRate: Number(dailyRate),
        otRate: Number(otRate),
      });
      onSaved(saved);
      onClose();
    } catch (err) {
      const conflict = (err as { body?: { code?: string } })?.body?.code === 'DATA_CONFLICT';
      setSaveError(t(conflict ? 'wages.errors.DUPLICATE_WORKER' : wagesErrorKey(err)));
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      size="lg"
      eyebrow={t('wages.title')}
      title={t('wages.worker.title')}
      description={t('wages.worker.text')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="worker-form" loading={saving} disabled={!ready}>
          {t('wages.worker.save')}
        </Button>
      }
    >
      <form id="worker-form" className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.grid3}>
          <TextField label={t('wages.worker.code')} value={code} onChange={(e) => setCode(e.target.value)} required />
          <TextField label={t('wages.worker.name')} value={name} onChange={(e) => setName(e.target.value)} required />
          <SelectField
            label={t('wages.field.crew')}
            value={crew}
            onChange={(e) => setCrew(e.target.value as Crew)}
            options={CREWS.map((c) => ({ value: c, label: t(`wages.crew.${c}`) }))}
            required
          />
          <TextField label={t('wages.worker.site')} value={site} onChange={(e) => setSite(e.target.value)} />
          <TextField
            label={t('wages.field.dailyRate')}
            inputMode="decimal"
            value={dailyRate}
            onChange={(e) => setDailyRate(e.target.value)}
            required
          />
          <TextField
            label={t('wages.field.otRate')}
            inputMode="decimal"
            value={otRate}
            onChange={(e) => setOtRate(e.target.value)}
            required
          />
        </div>
        {saveError && <Callout tone="crit">{saveError}</Callout>}
      </form>
    </Dialog>
  );
}
