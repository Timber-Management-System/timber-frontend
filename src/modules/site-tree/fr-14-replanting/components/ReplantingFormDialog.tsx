'use client';

/** FR-14 · Add a replanting job, or update one (progress, survival check) with a reason. */
import { useEffect, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { useT } from '@/web-requirements/wr-08-multi-language';

import {
  createReplantingRecord,
  getReplantingFormOptions,
  replantingSaveError,
  updateReplantingRecord,
  type ReplantingFormOptions,
} from '../api/replanting.api';
import { REASON_MIN, toFormValues, TREE_MAX, validateReplanting, type FieldErrors } from '../schemas/replanting.schema';
import type { ReplantingFormValues, ReplantingRecord, ReplantingStatus } from '../types/replanting.types';

import styles from './Replanting.module.css';
import { REPLANT_STATUSES } from './status';

const FORM_ID = 'replanting-form';

export function ReplantingFormDialog({
  item,
  felled,
  planted,
  onClose,
  onSaved,
}: {
  item?: ReplantingRecord;
  /** Trees felled per lot (FR-16). */
  felled: Record<string, number>;
  /** Seedlings planted or planned per lot (not cancelled), for the hint. */
  planted: Record<string, number>;
  onClose: () => void;
  onSaved: (saved: ReplantingRecord, created: boolean) => void;
}) {
  const t = useT();
  const { user } = useSession();
  const today = companyToday();
  const [values, setValues] = useState<ReplantingFormValues>(() => toFormValues(item));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [options, setOptions] = useState<ReplantingFormOptions>({ lots: [], teams: [], species: [], supervisors: [] });
  const { lots, teams, supervisors: coordinators } = options;

  useEffect(() => {
    let active = true;
    getReplantingFormOptions()
      .then((o) => {
        if (active) setOptions(o);
      })
      .catch(() => {
        if (active) setFailed('common.loadError');
      });
    return () => {
      active = false;
    };
  }, []);

  const set = (field: keyof ReplantingFormValues) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    if (errors[field]) setErrors((errs) => ({ ...errs, [field]: undefined }));
  };
  const err = (field: keyof ReplantingFormValues) =>
    errors[field] ? t(errors[field] as string, { max: TREE_MAX, min: REASON_MIN }) : undefined;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const found = validateReplanting(values, today, Boolean(item));
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const lot = lots.find((l) => l.id === values.siteLotId);
    const team = teams.find((x) => x.id === values.teamId);
    const input = {
      plantingDate: values.plantingDate,
      siteLotId: values.siteLotId,
      siteLot: lot ? lot.label : (item?.siteLot ?? ''),
      species: values.species,
      treeCount: Number(values.treeCount),
      survivingCount: values.survivingCount.trim() === '' ? null : Number(values.survivingCount),
      lastCheckDate: values.lastCheckDate || null,
      teamId: values.teamId,
      teamName: team?.name ?? item?.teamName ?? '',
      supervisor: values.supervisor,
      notes: values.notes.trim(),
      status: values.status as ReplantingStatus,
    };
    setSaving(true);
    setFailed(null);
    try {
      const by = user?.fullName ?? '';
      const saved = item
        ? await updateReplantingRecord(item.id, input, values.reason, by, item.version)
        : await createReplantingRecord(input, by);
      onSaved(saved, !item);
      onClose();
    } catch (error) {
      const { fields, message } = replantingSaveError(error);
      setErrors(fields);
      setFailed(message);
      setSaving(false);
    }
  }

  const lotFelled = values.siteLotId ? (felled[values.siteLotId] ?? 0) : 0;
  const lotPlanted = values.siteLotId
    ? (planted[values.siteLotId] ?? 0) - (item?.siteLotId === values.siteLotId ? item.treeCount : 0)
    : 0;
  const statuses = REPLANT_STATUSES.filter((s) => s !== 'CANCELLED');
  const coordinatorOptions = [...new Set([...coordinators, ...(item ? [item.supervisor] : [])])];
  const speciesOptions = [...new Set([...options.species, ...(item ? [item.species] : [])])];
  const lotOptions = lots.map((l) => ({ value: l.id, label: l.label }));
  if (item && !lots.some((l) => l.id === item.siteLotId))
    lotOptions.push({ value: item.siteLotId, label: item.siteLot });
  const teamOptions = teams.map((x) => ({ value: x.id, label: x.name }));
  if (item && !teams.some((x) => x.id === item.teamId)) teamOptions.push({ value: item.teamId, label: item.teamName });

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('replanting.module')}
      title={item ? t('replanting.form.editTitle', { id: item.recordId }) : t('replanting.form.addTitle')}
      description={t('replanting.form.description')}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form={FORM_ID} loading={saving}>
          {item ? t('common.saveChanges') : t('replanting.add')}
        </Button>
      }
    >
      <form id={FORM_ID} onSubmit={submit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{t(failed, { min: REASON_MIN })}</Callout>}

        <FormSection number="01" title={t('replanting.section.planting')}>
          <SelectField
            label={t('replanting.fields.site')}
            value={values.siteLotId}
            onChange={set('siteLotId')}
            placeholder={t('common.select')}
            options={lotOptions}
            error={err('siteLotId')}
            hint={
              values.siteLotId
                ? t('replanting.form.lotHint', { felled: lotFelled, planted: Math.max(0, lotPlanted) })
                : undefined
            }
            required
          />
          <SelectField
            label={t('replanting.fields.status')}
            value={values.status}
            onChange={set('status')}
            options={statuses.map((s) => ({ value: s, label: t(`replanting.status.${s}`) }))}
            error={err('status')}
            required
          />
          <TextField
            label={t('replanting.fields.plantingDate')}
            type="date"
            value={values.plantingDate}
            onChange={set('plantingDate')}
            error={err('plantingDate')}
            hint={t('replanting.form.dateHint')}
            required
          />
          <SelectField
            label={t('replanting.fields.species')}
            value={values.species}
            onChange={set('species')}
            placeholder={t('common.select')}
            options={speciesOptions.filter(Boolean).map((s) => ({ value: s, label: s }))}
            error={err('species')}
            required
          />
          <TextField
            label={t('replanting.fields.treeCount')}
            type="number"
            inputMode="numeric"
            min={1}
            max={TREE_MAX}
            value={values.treeCount}
            onChange={set('treeCount')}
            error={err('treeCount')}
            required
          />
          <SelectField
            label={t('replanting.fields.responsibleTeam')}
            value={values.teamId}
            onChange={set('teamId')}
            placeholder={t('common.select')}
            options={teamOptions}
            hint={
              values.teamId
                ? t('replanting.form.teamHint', {
                    leader: teams.find((x) => x.id === values.teamId)?.leader ?? '',
                  })
                : undefined
            }
            error={err('teamId')}
            required
          />
          <SelectField
            label={t('replanting.fields.supervisor')}
            value={values.supervisor}
            onChange={set('supervisor')}
            placeholder={t('common.select')}
            options={coordinatorOptions.map((n) => ({ value: n, label: n }))}
            error={err('supervisor')}
            required
          />
          <FullWidth>
            <TextAreaField label={t('replanting.fields.notes')} value={values.notes} onChange={set('notes')} rows={2} />
          </FullWidth>
        </FormSection>

        <FormSection
          number="02"
          title={t('replanting.section.survival')}
          description={t('replanting.form.survivalHint')}
        >
          <TextField
            label={t('replanting.fields.survivingCount')}
            type="number"
            inputMode="numeric"
            min={0}
            value={values.survivingCount}
            onChange={set('survivingCount')}
            error={err('survivingCount')}
            disabled={values.status !== 'COMPLETED'}
          />
          <TextField
            label={t('replanting.fields.lastCheckDate')}
            type="date"
            value={values.lastCheckDate}
            onChange={set('lastCheckDate')}
            error={err('lastCheckDate')}
            max={today}
            disabled={values.status !== 'COMPLETED'}
          />
        </FormSection>

        {item && (
          <FormSection number="03" title={t('replanting.section.reason')} columns={1}>
            <TextField
              label={t('replanting.fields.reason')}
              hint={t('replanting.form.reasonHint', { min: REASON_MIN })}
              value={values.reason}
              onChange={set('reason')}
              error={err('reason')}
              required
            />
          </FormSection>
        )}

        <p className={styles.addedBy}>
          {t('replanting.form.addedBy', { name: item?.createdBy ?? user?.fullName ?? '' })}
        </p>
      </form>
    </Dialog>
  );
}
