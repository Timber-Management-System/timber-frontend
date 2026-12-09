'use client';

/**
 * FR-47 · S-18.20 Add wage record (dialog), also used to correct a record (BR-09: with a reason,
 * old and new values kept). Rates come from the worker's agreed rates and can be changed per week.
 */
import { useState, type FormEvent } from 'react';

import { checkAdjustmentReason } from '@/business-rules/br-09-no-delete-adjust-only';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { formatLkr } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { addWageRecord, adjustWageRecord, wagesErrorKey, type Actor } from '../api/wages.api';
import type { WageRecord, Worker } from '../types/wages.types';
import { grossPay, netPay, wageProblems } from '../utils/wages';

import styles from './Wages.module.css';

const FIELDS = ['daysWorked', 'dailyRate', 'otHours', 'otRate', 'allowances', 'deductions'] as const;
type Field = (typeof FIELDS)[number];

export function WageDialog({
  workers,
  week,
  record,
  takenWorkerIds,
  actor,
  onClose,
  onSaved,
}: {
  workers: Worker[];
  /** Monday of the week being entered. */
  week: string;
  /** Set to correct an existing record. */
  record?: WageRecord;
  /** Workers who already have a record this week (left out of the list). */
  takenWorkerIds: string[];
  actor: Actor;
  onClose: () => void;
  onSaved: (record: WageRecord) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const free = workers.filter((w) => !takenWorkerIds.includes(w.id));
  const [workerId, setWorkerId] = useState(record?.workerId ?? free[0]?.id ?? '');
  const worker = workers.find((w) => w.id === workerId);
  const [values, setValues] = useState<Record<Field, string>>(() => ({
    daysWorked: String(record?.daysWorked ?? 5),
    dailyRate: String(record?.dailyRate ?? worker?.dailyRate ?? 0),
    otHours: String(record?.otHours ?? 0),
    otRate: String(record?.otRate ?? worker?.otRate ?? 0),
    allowances: String(record?.allowances ?? 0),
    deductions: String(record?.deductions ?? 0),
  }));
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  const numbers = Object.fromEntries(FIELDS.map((f) => [f, Number(values[f] || 0)])) as Record<Field, number>;
  const problems = wageProblems(numbers);
  const set = (f: Field) => (e: { target: { value: string } }) => setValues({ ...values, [f]: e.target.value });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (problems.length || !workerId) return;
    if (record) {
      const check = checkAdjustmentReason(reason);
      if (!check.ok) {
        setReasonError(t(check.messageKey, check.params));
        return;
      }
    }
    setReasonError('');
    setSaving(true);
    setSaveError('');
    try {
      const saved = record
        ? await adjustWageRecord(record.id, numbers, reason, actor)
        : await addWageRecord({ workerId, weekStart: week, ...numbers }, actor);
      onSaved(saved);
      onClose();
    } catch (err) {
      setSaveError(t(wagesErrorKey(err)));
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
      title={t(record ? 'wages.adjust.title' : 'wages.add.title')}
      description={t(record ? 'wages.adjust.text' : 'wages.add.text')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="wage-form" loading={saving} disabled={problems.length > 0 || !workerId}>
          {t(record ? 'wages.adjust.save' : 'wages.add.save')}
        </Button>
      }
    >
      <form id="wage-form" className={styles.form} onSubmit={submit} noValidate>
        <SelectField
          label={t('wages.field.worker')}
          value={workerId}
          onChange={(e) => {
            const next = workers.find((w) => w.id === e.target.value);
            setWorkerId(e.target.value);
            if (next) setValues({ ...values, dailyRate: String(next.dailyRate), otRate: String(next.otRate) });
          }}
          options={(record ? workers : free).map((w) => ({
            value: w.id,
            label: `${w.name} · ${t(`wages.crew.${w.crew}`)}`,
          }))}
          disabled={Boolean(record)}
          hint={free.length === 0 && !record ? t('wages.add.allEntered') : worker?.site}
          required
        />
        <div className={styles.grid3}>
          {FIELDS.map((f) => (
            <TextField
              key={f}
              label={t(`wages.field.${f}`)}
              inputMode="decimal"
              value={values[f]}
              onChange={set(f)}
              required={f === 'daysWorked' || f === 'dailyRate'}
            />
          ))}
        </div>
        <div className={styles.totals} aria-live="polite">
          <span>
            {t('wages.field.gross')}: <strong>{formatLkr(grossPay(numbers), locale)}</strong>
          </span>
          <span>
            {t('wages.field.net')}: <strong>{formatLkr(netPay(numbers), locale)}</strong>
          </span>
        </div>
        {problems.map((p) => (
          <Callout key={p} tone="crit">
            {t(p)}
          </Callout>
        ))}
        {record && (
          <TextAreaField
            label={t('common.reason')}
            hint={t('wages.adjust.reasonHint')}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={reasonError}
            required
          />
        )}
        {saveError && <Callout tone="crit">{saveError}</Callout>}
      </form>
    </Dialog>
  );
}
