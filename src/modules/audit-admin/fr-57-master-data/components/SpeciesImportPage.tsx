'use client';

/**
 * S-22.7 Import species: upload a CSV file (Excel: "Save as CSV"), match its columns, check every row, import.
 * Rows with errors are left out and species that already exist are never changed.
 */
import Link from 'next/link';
import { useState, type ChangeEvent } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Stepper } from '@/shared/components/ui/Stepper';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { importSpecies } from '../api/changes.api';
import {
  IMPORT_FIELDS,
  matchColumns,
  parseCsv,
  TEMPLATE_HEADERS,
  toImportRows,
  type ColumnMatch,
} from '../api/import-format';
import type { ImportResult, ImportRow } from '../types/changes.types';

import styles from './MasterList.module.css';

const MAX_ROWS = 500;
const MAX_BYTES = 1_000_000;
const TONE: Record<ImportResult['rows'][number]['status'], BadgeTone> = {
  MATCHED: 'ok',
  FAILED: 'crit',
  DUPLICATE: 'warn',
};

export function SpeciesImportPage() {
  const t = useT();
  const canCreate = usePermission('users-settings', 'C');
  const [step, setStep] = useState(0);
  const [table, setTable] = useState<string[][]>([]);
  const [match, setMatch] = useState<ColumnMatch | null>(null);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const headers = IMPORT_FIELDS.map((f) => TEMPLATE_HEADERS[f]);
  const template = () =>
    downloadCsv('species-template.csv', headers, [['TEK', 'Teak', 'Tectona grandis', 'No', '', '']]);

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (file.size > MAX_BYTES) return setError(t('masterData.speciesImport.tooBig'));
    const parsed = parseCsv(await file.text());
    if (parsed.length < 2) return setError(t('masterData.speciesImport.noRows'));
    setTable(parsed);
    setMatch(matchColumns(parsed[0]));
    setStep(1);
  }

  async function run(list: ImportRow[], dryRun: boolean) {
    setBusy(true);
    setError('');
    try {
      const answer = await importSpecies(list, dryRun);
      setResult(answer);
      setStep(dryRun ? 2 : 3);
    } catch {
      setError(t('common.saveError'));
    }
    setBusy(false);
  }

  function check() {
    if (!match) return;
    if (match.code < 0 || match.nameEn < 0) return setError(t('masterData.speciesImport.needColumns'));
    const list = toImportRows(table, match);
    if (list.length === 0) return setError(t('masterData.speciesImport.noRows'));
    if (list.length > MAX_ROWS) return setError(t('masterData.speciesImport.tooMany', { max: MAX_ROWS }));
    setRows(list);
    void run(list, true);
  }

  const failed = (result?.rows ?? []).filter((r) => r.status !== 'MATCHED');
  const byRow = new Map(rows.map((r) => [r.row, r]));
  const downloadErrors = () =>
    downloadCsv(
      'species-import-errors.csv',
      [t('masterData.speciesImport.col.row'), ...headers, t('masterData.speciesImport.col.problem')],
      failed.map((f) => {
        const r = byRow.get(f.row);
        return [f.row, ...IMPORT_FIELDS.map((field) => r?.[field] ?? ''), f.message ?? ''];
      }),
    );

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[
          { label: t('masterData.admin') },
          { label: t('masterData.title'), href: '/audit-admin/master-data' },
          { label: t('masterData.speciesImport.crumb') },
        ]}
        title={t('masterData.speciesImport.title')}
        actions={
          <>
            {(step === 1 || step === 2) && (
              <Button
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  setError('');
                  setStep(step - 1);
                }}
              >
                {t('common.back')}
              </Button>
            )}
            {step === 1 && (
              <Button loading={busy} onClick={check}>
                {t('masterData.speciesImport.check')}
              </Button>
            )}
            {step === 2 && (
              <Button loading={busy} disabled={!result?.ready} onClick={() => void run(rows, false)}>
                {t('masterData.speciesImport.run', { count: result?.ready ?? 0 })}
              </Button>
            )}
          </>
        }
      />

      {!canCreate && <Callout tone="info">{t('masterData.speciesImport.noAccess')}</Callout>}
      {canCreate && (
        <div className={styles.flow}>
          <Stepper
            steps={(['upload', 'match', 'check', 'import'] as const).map((s) =>
              t(`masterData.speciesImport.steps.${s}`),
            )}
            current={step}
            label={t('common.progress')}
            completedLabel={t('common.completed')}
          />
          {error && <Callout tone="crit">{error}</Callout>}

          {step === 0 && (
            <>
              <Callout tone="info">{t('masterData.speciesImport.uploadHelp', { max: MAX_ROWS })}</Callout>
              <label>
                <span>{t('masterData.speciesImport.file')}</span>{' '}
                <input type="file" accept=".csv,text/csv" onChange={onFile} />
              </label>
              <div className={styles.buttons}>
                <Button variant="secondary" onClick={template}>
                  {t('masterData.speciesImport.template')}
                </Button>
              </div>
            </>
          )}

          {step === 1 && match && (
            <div className={styles.filters}>
              {IMPORT_FIELDS.map((field) => (
                <SelectField
                  key={field}
                  label={TEMPLATE_HEADERS[field]}
                  value={String(match[field])}
                  onChange={(e) => setMatch({ ...match, [field]: Number(e.target.value) })}
                  options={[
                    { value: '-1', label: t('masterData.speciesImport.notInFile') },
                    ...table[0].map((header, i) => ({ value: String(i), label: header || `#${i + 1}` })),
                  ]}
                  required={field === 'code' || field === 'nameEn'}
                />
              ))}
            </div>
          )}

          {step === 2 && result && (
            <>
              <StatTiles
                label={t('masterData.speciesImport.summary')}
                tiles={[
                  { id: 'rows', label: t('masterData.speciesImport.tiles.rows'), value: result.total, icon: false },
                  { id: 'ready', label: t('masterData.speciesImport.tiles.ready'), value: result.ready, icon: false },
                  {
                    id: 'errors',
                    label: t('masterData.speciesImport.tiles.errors'),
                    value: result.errors,
                    icon: false,
                  },
                  {
                    id: 'duplicates',
                    label: t('masterData.speciesImport.tiles.duplicates'),
                    value: result.duplicates,
                    icon: false,
                  },
                ]}
              />
              <DataTable caption={t('masterData.speciesImport.title')} minWidth={820}>
                <thead>
                  <tr>
                    {(['row', 'code', 'name', 'scientific', 'protected', 'result', 'problem'] as const).map((c) => (
                      <th key={c} scope="col">
                        {t(`masterData.speciesImport.col.${c}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((r) => (
                    <tr key={r.row}>
                      <td>{r.row}</td>
                      <td className={tableStyles.mono}>{byRow.get(r.row)?.code || '-'}</td>
                      <td>{byRow.get(r.row)?.nameEn || '-'}</td>
                      <td>{byRow.get(r.row)?.scientificName || '-'}</td>
                      <td>{byRow.get(r.row)?.protectedText || '-'}</td>
                      <td>
                        <Badge tone={TONE[r.status]}>{t(`masterData.speciesImport.status.${r.status}`)}</Badge>
                      </td>
                      <td>{r.message ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
              <div className={styles.buttons}>
                <Button variant="secondary" onClick={template}>
                  {t('masterData.speciesImport.template')}
                </Button>
                {failed.length > 0 && (
                  <Button variant="secondary" onClick={downloadErrors}>
                    {t('masterData.speciesImport.errorRows')}
                  </Button>
                )}
              </div>
            </>
          )}

          {step === 3 && result && (
            <>
              <Callout tone="ok">{t('masterData.speciesImport.done', { count: result.imported })}</Callout>
              <div className={styles.buttons}>
                <Link href="/audit-admin/master-data/species" className={buttonClassName({ variant: 'primary' })}>
                  {t('masterData.speciesImport.toList')}
                </Link>
                {failed.length > 0 && (
                  <Button variant="secondary" onClick={downloadErrors}>
                    {t('masterData.speciesImport.errorRows')}
                  </Button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
