'use client';

import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { SpeciesErrorCode } from '../api/species';

interface AddSpeciesDialogProps {
  open: boolean;
  onClose: () => void;
  /** Resolves to null when saved, or the reason it was refused. */
  onSubmit: (name: string, reason: string) => Promise<SpeciesErrorCode | 'FAILED' | null>;
}

export function AddSpeciesDialog({ open, onClose, onSubmit }: AddSpeciesDialogProps) {
  const t = useT();
  const [name, setName] = useState('');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<SpeciesErrorCode | 'FAILED' | null>(null);
  const [saving, setSaving] = useState(false);

  // Start clean every time the popup opens.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName('');
      setReason('');
      setProblem(null);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    const result = await onSubmit(name, reason);
    setSaving(false);
    setProblem(result);
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      eyebrow={t('protectedSpecies.eyebrow')}
      title={t('protectedSpecies.addTitle')}
      closeLabel={t('common.close')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" form="add-species-form" loading={saving}>
            {t('protectedSpecies.add')}
          </Button>
        </>
      }
    >
      <form id="add-species-form" onSubmit={submit} noValidate style={{ display: 'grid', gap: 16 }}>
        {problem && <Callout tone="crit">{t(`protectedSpecies.errors.${problem}`)}</Callout>}
        <TextField
          label={t('protectedSpecies.name')}
          value={name}
          required
          autoFocus
          error={problem === 'NAME_REQUIRED' ? t('protectedSpecies.errors.NAME_REQUIRED') : undefined}
          onChange={(e) => setName(e.target.value)}
        />
        <TextField
          label={t('protectedSpecies.reason')}
          value={reason}
          hint={t('protectedSpecies.reasonHint')}
          onChange={(e) => setReason(e.target.value)}
        />
      </form>
    </Dialog>
  );
}
