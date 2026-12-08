'use client';

/** FR-55 · S-20.2 Schedule editor: what to send, in which format, how often, and to whom. */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { exportErrorKey, saveSchedule, type Schedule, type ScheduleInput } from '../api/export.api';
import type { ReportDef } from '../utils/catalog';
import {
  COVERAGES,
  FORMATS,
  FREQUENCIES,
  MAX_RECIPIENTS,
  nextRun,
  scheduleProblems,
  type Frequency,
} from '../utils/schedule';

import { useWhen } from './when';
import styles from './Exports.module.css';

export function ScheduleDialog({
  reports,
  schedule,
  defaultReportId,
  by,
  onClose,
  onSaved,
}: {
  reports: ReportDef[];
  schedule?: Schedule;
  defaultReportId?: string;
  by: string;
  onClose: () => void;
  onSaved: (s: Schedule) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const when = useWhen();
  const firstReport = defaultReportId ?? reports[0]?.id ?? '';
  const [v, setV] = useState<ScheduleInput>(
    schedule ?? {
      name: firstReport ? t('exports.schedule.defaultName', { report: t(`exports.report.${firstReport}.title`) }) : '',
      reportId: firstReport,
      format: 'PDF',
      frequency: 'WEEKLY',
      day: 1,
      time: '07:00',
      coverage: 'PREVIOUS_WEEK',
      recipients: '',
      active: true,
    },
  );
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = <K extends keyof ScheduleInput>(k: K, value: ScheduleInput[K]) => setV({ ...v, [k]: value });
  const problems = scheduleProblems(v);
  const now = new Date();
  const next = nextRun(
    v,
    companyToday(),
    `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
  );

  function changeFrequency(f: Frequency) {
    setV({
      ...v,
      frequency: f,
      day: f === 'DAILY' ? 0 : 1,
      coverage: f === 'DAILY' ? 'PREVIOUS_DAY' : f === 'WEEKLY' ? 'PREVIOUS_WEEK' : 'PREVIOUS_MONTH',
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (problems.length) return;
    setSaving(true);
    setError('');
    try {
      const saved = await saveSchedule(v, schedule?.id, by);
      onSaved(saved);
      onClose();
    } catch (err) {
      setError(t(exportErrorKey(err)));
      setSaving(false);
    }
  }

  const err = (code: string) => (touched && problems.includes(code) ? t(`exports.errors.${code}`) : undefined);

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!saving}
      size="lg"
      eyebrow={t('exports.title')}
      title={t(schedule ? 'exports.schedule.editTitle' : 'exports.schedule.newTitle')}
      description={t('exports.schedule.text')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="schedule-form" loading={saving}>
          {t('exports.schedule.save')}
        </Button>
      }
    >
      <form id="schedule-form" className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.grid2}>
          <SelectField
            label={t('exports.field.report')}
            value={v.reportId}
            onChange={(e) => set('reportId', e.target.value)}
            options={reports.map((r) => ({ value: r.id, label: t(`exports.report.${r.id}.title`) }))}
            required
          />
          <TextField
            label={t('exports.field.name')}
            value={v.name}
            onChange={(e) => set('name', e.target.value)}
            error={err('NAME_REQUIRED')}
            required
          />
        </div>
        <div className={styles.grid3}>
          <SelectField
            label={t('exports.field.frequency')}
            value={v.frequency}
            onChange={(e) => changeFrequency(e.target.value as Frequency)}
            options={FREQUENCIES.map((f) => ({ value: f, label: t(`exports.frequency.${f}`) }))}
          />
          {v.frequency === 'WEEKLY' && (
            <SelectField
              label={t('exports.field.weekday')}
              value={String(v.day)}
              onChange={(e) => set('day', Number(e.target.value))}
              options={[1, 2, 3, 4, 5, 6, 7].map((d) => ({ value: String(d), label: t(`exports.weekday.${d}`) }))}
            />
          )}
          {v.frequency === 'MONTHLY' && (
            <SelectField
              label={t('exports.field.monthDay')}
              hint={t('exports.field.monthDayHint')}
              value={String(v.day)}
              onChange={(e) => set('day', Number(e.target.value))}
              options={Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
            />
          )}
          <TextField
            label={t('exports.field.time')}
            type="time"
            value={v.time}
            onChange={(e) => set('time', e.target.value)}
            error={err('INVALID_TIME')}
          />
        </div>
        <div className={styles.grid2}>
          <SelectField
            label={t('exports.field.format')}
            value={v.format}
            onChange={(e) => set('format', e.target.value as ScheduleInput['format'])}
            options={FORMATS.map((f) => ({ value: f, label: t(`exports.format.${f}`) }))}
          />
          <SelectField
            label={t('exports.field.coverage')}
            value={v.coverage}
            onChange={(e) => set('coverage', e.target.value as ScheduleInput['coverage'])}
            options={COVERAGES.map((c) => ({ value: c, label: t(`exports.coverage.${c}`) }))}
          />
        </div>
        <TextAreaField
          label={t('exports.field.recipients')}
          hint={t('exports.field.recipientsHint', { max: MAX_RECIPIENTS })}
          value={v.recipients}
          onChange={(e) => set('recipients', e.target.value)}
          error={err('INVALID_EMAIL') ?? err('RECIPIENT_REQUIRED') ?? err('TOO_MANY_RECIPIENTS')}
          rows={2}
          required
        />
        <p className={styles.preview} aria-live="polite">
          {t('exports.schedule.preview', { when: when(v), next: `${formatDate(next.date, locale)} ${next.time}` })}
        </p>
        {error && <Callout tone="crit">{error}</Callout>}
      </form>
    </Dialog>
  );
}
