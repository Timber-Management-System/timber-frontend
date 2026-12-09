'use client';

/**
 * FR-55 · S-11.7 Export now. Builds a CSV (opens in Excel) of the chosen report and period and
 * downloads it. For a PDF, open the report and use Print / save as PDF (WR-07).
 */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { downloadCsv, exportNow, type Headings } from '../api/export.api';
import type { ReportDef } from '../utils/catalog';
import { coverageRange } from '../utils/schedule';

import styles from './Exports.module.css';

type Period = 'THIS_MONTH' | 'PREVIOUS_MONTH' | 'THIS_YEAR';
const PERIODS: Period[] = ['THIS_MONTH', 'PREVIOUS_MONTH', 'THIS_YEAR'];

function rangeOf(period: Period, today: string) {
  if (period === 'PREVIOUS_MONTH') return coverageRange('PREVIOUS_MONTH', today);
  if (period === 'THIS_YEAR') return { from: `${today.slice(0, 4)}-01-01`, to: today };
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

export function ExportDialog({
  reports,
  defaultReportId,
  by,
  onClose,
  onDone,
}: {
  /** Only reports with a data source the browser can export. */
  reports: ReportDef[];
  defaultReportId?: string;
  by: string;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const [reportId, setReportId] = useState(
    reports.some((r) => r.id === defaultReportId) ? (defaultReportId as string) : (reports[0]?.id ?? ''),
  );
  const [period, setPeriod] = useState<Period>('THIS_YEAR');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const report = reports.find((r) => r.id === reportId);
  const snapshot = report?.source !== 'invoices';
  const range = snapshot ? { from: today, to: today } : rangeOf(period, today);

  const headings: Headings = {
    invoices: ['number', 'customerCode', 'customer', 'issueDate', 'dueDate', 'total', 'paid', 'balance', 'status'].map(
      (k) => t(`exports.csv.invoices.${k}`),
    ),
    permits: ['permit', 'site', 'species', 'allocated', 'used', 'remaining', 'status', 'validUntil'].map((k) =>
      t(`exports.csv.permits.${k}`),
    ),
    expiry: ['document', 'kind', 'holder', 'expiresOn', 'daysLeft'].map((k) => t(`exports.csv.expiry.${k}`)),
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!report?.source) return;
    setBusy(true);
    setError('');
    try {
      const file = await exportNow(report.source, report.id, range, headings, by);
      downloadCsv(file);
      onDone(t('exports.now.doneMsg', { file: file.filename, rows: file.rows }));
      onClose();
    } catch {
      setError(t('exports.now.failed'));
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      dismissible={!busy}
      eyebrow={t('exports.title')}
      title={t('exports.now.title')}
      description={t('exports.now.text')}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <Button type="submit" form="export-form" loading={busy} disabled={!report}>
          {t('exports.now.download')}
        </Button>
      }
    >
      <form id="export-form" className={styles.form} onSubmit={submit} noValidate>
        <SelectField
          label={t('exports.field.report')}
          value={reportId}
          onChange={(e) => setReportId(e.target.value)}
          options={reports.map((r) => ({ value: r.id, label: t(`exports.report.${r.id}.title`) }))}
        />
        {snapshot ? (
          <p className={styles.preview}>{t('exports.now.snapshot', { date: formatDate(today, locale) })}</p>
        ) : (
          <SelectField
            label={t('exports.field.period')}
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
            options={PERIODS.map((p) => ({ value: p, label: t(`exports.period.${p}`) }))}
            hint={t('exports.now.range', { from: formatDate(range.from, locale), to: formatDate(range.to, locale) })}
          />
        )}
        <p className={styles.preview}>{t('exports.now.formatNote')}</p>
        {error && <Callout tone="crit">{error}</Callout>}
      </form>
    </Dialog>
  );
}
