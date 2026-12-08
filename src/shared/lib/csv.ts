/**
 * The one CSV export for every page, so downloaded files open the same way everywhere:
 *   - UTF-8 with a byte-order mark, so Excel shows Sinhala and Tamil text correctly
 *   - quotes around values with commas, quotes or line breaks
 *   - values starting with = + - @ are prefixed with ' so a spreadsheet never runs them as formulas
 *   - Windows line endings, file name with today's date: transport-permits-2026-12-09.csv
 *
 *   downloadCsv('transport-permits', [t('col.ref'), t('col.status')], rows.map((r) => [r.ref, t(`status.${r.status}`)]));
 */
export type CsvValue = string | number | boolean | null | undefined;

function cell(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  let text = String(value);
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(columns: string[], rows: CsvValue[][]): string {
  return [columns, ...rows].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n';
}

/** "transport-permits" → "transport-permits-2026-12-09.csv" (today in the company time zone). */
export function csvFileName(name: string, today = new Date()): string {
  const date = today.toLocaleDateString('en-CA', { timeZone: process.env.NEXT_PUBLIC_TIMEZONE || 'Asia/Colombo' });
  const safe = name.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'export';
  return `${safe}-${date}.csv`;
}

/** Saves a CSV file in the browser. Returns the file name, for a "Downloaded …" message. */
export function downloadCsv(name: string, columns: string[], rows: CsvValue[][]): string {
  const filename = name.endsWith('.csv') ? name : csvFileName(name);
  const blob = new Blob(['﻿', toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
