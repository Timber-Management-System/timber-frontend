'use client';

/**
 * FR-41 · S-23.4 Return inspection – yard (mobile). Big touch targets, one column on a phone:
 * how much came back, what condition it is in, and a note. The stock movement (restock, re-grade,
 * write-off) only happens after the resolution is approved (BR-07, BR-05).
 */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { RadioGroup } from '@/shared/components/ui/Checkbox';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import type { ItemCondition, LedgerCase } from '@/shared/types/sales-ledger';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { recordInspection, returnsErrorKey, type Actor } from '../api/returns.api';

import styles from './Returns.module.css';

const CONDITIONS: ItemCondition[] = ['RESTOCK', 'REGRADE', 'WRITE_OFF'];

export function InspectionForm({
  caseItem,
  claimedM3,
  actor,
  onSaved,
}: {
  caseItem: LedgerCase;
  claimedM3: number;
  actor: Actor;
  onSaved: () => void;
}) {
  const t = useT();
  const [accepted, setAccepted] = useState(claimedM3 ? String(claimedM3) : '0');
  const [condition, setCondition] = useState<ItemCondition>('RESTOCK');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const value = Number(accepted);
    if (accepted.trim() === '' || !Number.isFinite(value) || value < 0 || (claimedM3 > 0 && value > claimedM3)) {
      setError(t('returns.errors.ACCEPTED_TOO_HIGH'));
      return;
    }
    setError('');
    setSaving(true);
    setSaveError('');
    try {
      await recordInspection(caseItem.id, { acceptedM3: value, condition, notes }, actor);
      onSaved();
    } catch (err) {
      setSaveError(t(returnsErrorKey(err)));
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <TextField
        label={t('returns.inspection.accepted')}
        inputMode="decimal"
        value={accepted}
        onChange={(e) => setAccepted(e.target.value)}
        hint={t('returns.inspection.acceptedHint', { claimed: claimedM3 })}
        error={error}
        required
      />
      <RadioGroup
        legend={t('returns.inspection.condition')}
        name={`condition-${caseItem.id}`}
        value={condition}
        onChange={(v) => setCondition(v as ItemCondition)}
        options={CONDITIONS.map((c) => ({
          value: c,
          label: t(`returns.condition.${c}`),
          description: t(`returns.conditionHint.${c}`),
        }))}
      />
      <TextAreaField
        label={t('returns.inspection.notes')}
        hint={t('returns.inspection.notesHint')}
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      {saveError && <Callout tone="crit">{saveError}</Callout>}
      <Button type="submit" loading={saving} className={styles.wideButton}>
        {t('returns.inspection.save')}
      </Button>
    </form>
  );
}
