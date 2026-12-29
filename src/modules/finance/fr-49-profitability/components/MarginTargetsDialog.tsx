'use client';

/** S-28.7 Margin targets: the company target, the minimum and a target per species. */
import { useEffect, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { getMarginTargets, saveMarginTargets, type MarginTargets } from '../api/profitability.api';
import { targetErrors, toPct, type TargetForm } from '../utils/margin-targets';

import styles from './Profitability.module.css';

const FORM_ID = 'margin-targets-form';

export function MarginTargetsDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const t = useT();
  const [targets, setTargets] = useState<MarginTargets | null>(null);
  const [form, setForm] = useState<TargetForm | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState('');
  const [saving, setSaving] = useState(false);
  const text = (n?: number) => (n === undefined ? '' : String(n));

  useEffect(() => {
    let cancelled = false;
    getMarginTargets()
      .then((found) => {
        if (cancelled) return;
        setTargets(found);
        setForm({
          target: text(found.targetPct),
          minimum: text(found.minimumPct),
          warnWithin: text(found.warnWithinPts),
          species: Object.fromEntries(found.speciesTargets.map((s) => [s.speciesId, text(s.targetPct)])),
        });
      })
      .catch(() => !cancelled && setFailure(t('common.loadError')));
    return () => {
      cancelled = true;
    };
  }, [t]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!targets || !form) return;
    const found = targetErrors(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setFailure('');
    try {
      await saveMarginTargets({
        targetPct: Number(form.target),
        minimumPct: Number(form.minimum),
        warnWithinPts: toPct(form.warnWithin),
        speciesTargets: targets.speciesTargets.map((s) => ({
          ...s,
          targetPct: toPct(form.species[s.speciesId] ?? ''),
        })),
      });
      onSaved();
      onClose();
    } catch {
      setFailure(t('common.saveError'));
      setSaving(false);
    }
  }

  const field = (key: string, label: string, value: string, onChange: (v: string) => void) => (
    <TextField
      key={key}
      label={label}
      inputMode="decimal"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={errors[key] && t(`profit.targets.errors.${errors[key]}`)}
    />
  );

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('profit.targets.title')}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={saving} disabled={!form}>
          {t('profit.targets.save')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate className={styles.targetForm}>
        {failure && <Callout tone="crit">{failure}</Callout>}
        {!form && !failure && <p className={styles.muted}>{t('common.loading')}</p>}
        {targets && form && (
          <>
            <div className={styles.targetFields}>
              {field('target', t('profit.targets.company'), form.target, (v) => setForm({ ...form, target: v }))}
              {field('minimum', t('profit.targets.minimum'), form.minimum, (v) => setForm({ ...form, minimum: v }))}
              {targets.speciesTargets.map((s) =>
                field(
                  `species-${s.speciesId}`,
                  t('profit.targets.species', { species: s.species }),
                  form.species[s.speciesId] ?? '',
                  (v) => setForm({ ...form, species: { ...form.species, [s.speciesId]: v } }),
                ),
              )}
              {field('warnWithin', t('profit.targets.warnWithin'), form.warnWithin, (v) =>
                setForm({ ...form, warnWithin: v }),
              )}
            </div>
            <p className={styles.muted}>{t('profit.targets.speciesHint')}</p>
            <Callout tone="info">{t('profit.targets.overheads')}</Callout>
          </>
        )}
      </form>
    </Dialog>
  );
}
