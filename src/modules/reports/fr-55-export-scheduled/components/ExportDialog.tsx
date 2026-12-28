'use client';

/**
 * FR-55 · S-11.7 Export now. Builds the chosen report and period as an A4 PDF ready to print (WR-07,
 * fixed print margins, works in Sinhala and Tamil) or as a CSV that opens in Excel, and downloads it.
 */
import { useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { RadioGroup } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { SelectField } from '@/shared/components/ui/SelectField';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatDateTime, intlLocale } from '@/shared/lib/format';
import { PdfDocument, type PdfColumn } from '@/web-requirements/wr-07-printing';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { downloadCsv, exportRows, logExport, type Cell } from '../api/export.api';
import type { ExportSource, ReportDef } from '../utils/catalog';
import { coverageRange } from '../utils/schedule';

import styles from './Exports.module.css';

type Period = 'THIS_MONTH' | 'PREVIOUS_MONTH' | 'THIS_YEAR';
const PERIODS: Period[] = ['THIS_MONTH', 'PREVIOUS_MONTH', 'THIS_YEAR'];

type Format = 'PDF' | 'CSV';
const FORMATS: Format[] = ['PDF', 'CSV'];

/**
 * The columns of each exportable report, in the order exportRows() returns them. `kind` says how the
 * PDF shows a value (the CSV keeps raw values for spreadsheets); `status` names the text for a code.
 */
type Kind = 'text' | 'code' | 'date' | 'money' | 'm3' | 'int';
interface Column {
  key: string;
  kind: Kind;
  /** Share of the PDF table width; the CSV has no widths. */
  width?: number;
  status?: string;
  /** Left out of the PDF so the table fits a portrait A4 page (the CSV keeps every column). */
  csvOnly?: boolean;
}
const COLUMNS: Record<ExportSource, Column[]> = {
  invoices: [
    { key: 'number', kind: 'code', width: 0.17 },
    { key: 'customerCode', kind: 'code', csvOnly: true },
    { key: 'customer', kind: 'text' },
    { key: 'issueDate', kind: 'date', width: 0.13 },
    { key: 'dueDate', kind: 'date', width: 0.13 },
    { key: 'total', kind: 'money', width: 0.15 },
    { key: 'paid', kind: 'money', csvOnly: true },
    { key: 'balance', kind: 'money', width: 0.15 },
    { key: 'status', kind: 'text', width: 0.1, status: 'invoicing.status' },
  ],
  permits: [
    { key: 'permit', kind: 'code', width: 0.15 },
    { key: 'site', kind: 'text' },
    { key: 'species', kind: 'text', width: 0.12 },
    { key: 'allocated', kind: 'm3', width: 0.1 },
    { key: 'used', kind: 'm3', width: 0.1 },
    { key: 'remaining', kind: 'm3', width: 0.1 },
    { key: 'status', kind: 'text', width: 0.14, status: 'fellingPermit.status' },
    { key: 'validUntil', kind: 'date', width: 0.13 },
  ],
  expiry: [
    { key: 'document', kind: 'code', width: 0.16 },
    { key: 'kind', kind: 'text', width: 0.2, status: 'expiry.kind' },
    { key: 'holder', kind: 'text' },
    { key: 'expiresOn', kind: 'date', width: 0.13 },
    { key: 'daysLeft', kind: 'int', width: 0.1 },
  ],
};
const RIGHT: Kind[] = ['money', 'm3', 'int'];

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
  const [format, setFormat] = useState<Format>('PDF');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const report = reports.find((r) => r.id === reportId);
  const snapshot = report?.source !== 'invoices';
  const range = snapshot ? { from: today, to: today } : rangeOf(period, today);

  const heading = (source: ExportSource, c: Column) => t(`exports.csv.${source}.${c.key}`);

  /** How a value reads in the PDF: dates in the admin format, amounts with separators, codes as text. */
  function show(c: Column, v: Cell): string {
    if (v === '' || v === null || v === undefined) return '';
    if (c.status) return t(`${c.status}.${v}`);
    if (c.kind === 'date') return formatDate(String(v), locale);
    if (typeof v !== 'number') return String(v);
    const digits = c.kind === 'money' ? 2 : c.kind === 'm3' ? 2 : 0;
    return new Intl.NumberFormat(intlLocale(locale), {
      minimumFractionDigits: c.kind === 'money' ? 2 : 0,
      maximumFractionDigits: digits,
    }).format(v);
  }

  async function downloadPdf(source: ExportSource, title: string, name: string, rows: Cell[][]): Promise<number> {
    const columns = COLUMNS[source].map((c, index) => ({ ...c, index })).filter((c) => !c.csvOnly);
    const stamp = formatDateTime(new Date().toISOString(), locale);
    const when = snapshot
      ? formatDate(today, locale)
      : t('exports.now.range', { from: formatDate(range.from, locale), to: formatDate(range.to, locale) });
    const pdf = new PdfDocument({ title, footer: `TimberTrack · ${title} · ${when}`, author: by });
    pdf.heading(title, formatDate(today, locale));
    pdf.fields(
      [
        [snapshot ? t('exports.pdf.asOf') : t('exports.pdf.period'), when],
        [t('exports.pdf.rows'), String(rows.length)],
        [t('exports.pdf.exportedBy'), by],
        [t('exports.pdf.exportedOn'), stamp],
      ],
      4,
    );
    const pdfColumns: PdfColumn[] = columns.map((c) => ({
      label: heading(source, c),
      width: c.width,
      align: RIGHT.includes(c.kind) ? 'right' : 'left',
    }));
    pdf.table(
      pdfColumns,
      rows.map((row) => columns.map((c) => show(c, row[c.index]))),
    );
    if (rows.length === 0) pdf.paragraph(t('exports.pdf.empty'));
    const blob = await pdf.toBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return blob.size;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!report?.source) return;
    const source = report.source;
    setBusy(true);
    setError('');
    try {
      const { name, rows } = await exportRows(source, report.id, range);
      const bytes =
        format === 'PDF'
          ? await downloadPdf(source, t(`exports.report.${report.id}.title`), name, rows)
          : downloadCsv(
              name,
              COLUMNS[source].map((c) => heading(source, c)),
              rows,
            );
      await logExport(report.id, format, rows.length, bytes, by);
      onDone(t('exports.now.doneMsg', { file: `${name}.${format.toLowerCase()}`, rows: rows.length }));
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
          {t(format === 'PDF' ? 'exports.now.downloadPdf' : 'exports.now.download')}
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
        <RadioGroup
          legend={t('exports.field.format')}
          name="export-format"
          inline
          value={format}
          onChange={(v) => setFormat(v as Format)}
          options={FORMATS.map((f) => ({ value: f, label: t(`exports.format.${f}`) }))}
        />
        <p className={styles.preview}>{t('exports.now.formatNote')}</p>
        {error && <Callout tone="crit">{error}</Callout>}
      </form>
    </Dialog>
  );
}
