'use client';

/**
 * FR-51 · S-11.3 Felling, production & yield report.
 *
 * Reads left to right like the timber itself: trees felled → logs sawn → sawn timber out →
 * wastage and by-products. Yield and wastage follow BR-14 (they add up to 100 %); runs with a
 * mixed bark basis (BR-15) or impossible figures are left out and listed so they get fixed.
 */
import { Fragment, useEffect, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Tabs } from '@/shared/components/ui/Tabs';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import {
  downloadFellingProduction,
  loadFellingProduction,
  type FellingProductionData,
  type FellingReportFormat,
} from '../api/felling-production.api';
import { checkRun, fellingGroups, inRange, WASTAGE_KINDS, yieldGroup, yieldGroups, yieldTone } from '../utils/report';

import { PeriodSelect } from '@/shared/components/ui/PeriodSelect';
import { periodRange, type Period } from '@/shared/lib/period';

import styles from './FellingProduction.module.css';

type Tab = 'yield' | 'felling' | 'runs';

function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function FellingProductionPage() {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const [data, setData] = useState<FellingProductionData | null>(null);
  const [error, setError] = useState(false);
  const [period, setPeriod] = useState<Period>('QUARTER');
  const [tab, setTab] = useState<Tab>('yield');
  const [yieldBy, setYieldBy] = useState<'species' | 'machine'>('species');
  const [fellBy, setFellBy] = useState<'site' | 'species' | 'permitRef'>('site');
  const [downloading, setDownloading] = useState<FellingReportFormat | null>(null);
  const [downloadError, setDownloadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadFellingProduction()
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const { from, to } = periodRange(period, today);

  async function download(format: FellingReportFormat) {
    setDownloading(format);
    setDownloadError(false);
    try {
      const file = await downloadFellingProduction(format, from, to);
      saveFile(file.blob, file.fileName);
    } catch {
      setDownloadError(true);
    } finally {
      setDownloading(null);
    }
  }
  const m3 = (n: number, dp = 2) => `${formatNumber(n, locale, dp)} m³`;
  const pct = (n: number) => `${formatNumber(n, locale, 1)} %`;
  const settings = data?.settings ?? { method: 'SMALIAN', yieldTargetPct: 50, yieldLowPct: 42 };
  const tone = (p: number): BadgeTone => yieldTone(p, settings.yieldTargetPct, settings.yieldLowPct);

  const felling = data ? inRange(data.felling, from, to) : [];
  const checked = data ? inRange(data.runs, from, to).map(checkRun) : [];
  const counted = checked.filter((c) => c.check.ok).map((c) => c.run);
  const excluded = checked.filter((c) => !c.check.ok);
  const all = yieldGroup('all', counted);
  /** Rule message for a left-out run, with bark bases in words instead of codes. */
  const problem = (c: (typeof checked)[number]) => {
    if (c.check.ok) return '';
    const params = { ...c.check.params };
    for (const k of ['input', 'output'] as const) {
      if (params[k] === 'UNDER_BARK' || params[k] === 'OVER_BARK')
        params[k] = t(`fellingReport.bark.${params[k]}`).toLowerCase();
    }
    return t(c.check.messageKey, params);
  };
  const trees = felling.reduce((s, f) => s + f.trees, 0);
  const felledM3 = felling.reduce((s, f) => s + f.volumeM3, 0);

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('fellingReport.breadcrumb'), href: '/reports' }, { label: t('fellingReport.title') }]}
        title={t('fellingReport.title')}
        description={t('fellingReport.description')}
        actions={
          <>
            {(['csv', 'pdf'] as const).map((format) => (
              <Button
                key={format}
                variant="secondary"
                loading={downloading === format}
                disabled={downloading !== null}
                onClick={() => void download(format)}
              >
                {t(`fellingReport.download.${format}`)}
              </Button>
            ))}
          </>
        }
      />

      <div className={styles.toolbar}>
        <PeriodSelect value={period} onChange={setPeriod} today={today} />
        <p className={styles.basis}>
          {t('fellingReport.basisNote', {
            method: t(`fellingReport.method.${settings.method}`),
            target: settings.yieldTargetPct,
          })}
        </p>
      </div>

      {!data && !error && <p className={styles.muted}>{t('common.loading')}</p>}
      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {downloadError && <Callout tone="crit">{t('fellingReport.download.error')}</Callout>}

      {data && felling.length === 0 && checked.length === 0 && (
        <EmptyState icon="chart" title={t('fellingReport.empty')} text={t('fellingReport.emptyHint')} />
      )}

      {data && (felling.length > 0 || checked.length > 0) && (
        <>
          <ol className={styles.flow} aria-label={t('fellingReport.flow.label')}>
            <li>
              <span className={styles.flowLabel}>{t('fellingReport.flow.felled')}</span>
              <strong className={styles.flowValue}>{m3(felledM3, 1)}</strong>
              <span className={styles.flowSub}>{t('fellingReport.flow.felledSub', { trees })}</span>
            </li>
            <li>
              <span className={styles.flowLabel}>{t('fellingReport.flow.sawn')}</span>
              <strong className={styles.flowValue}>{m3(all.inputM3, 1)}</strong>
              <span className={styles.flowSub}>
                {t('fellingReport.flow.sawnSub', { logs: all.logs, runs: all.runs })}
              </span>
            </li>
            <li>
              <span className={styles.flowLabel}>{t('fellingReport.flow.output')}</span>
              <strong className={styles.flowValue}>{m3(all.outputM3, 1)}</strong>
              <span className={styles.flowSub}>{t('fellingReport.flow.outputSub', { pct: pct(all.yieldPct) })}</span>
            </li>
            <li>
              <span className={styles.flowLabel}>{t('fellingReport.flow.wastage')}</span>
              <strong className={styles.flowValue}>{m3(all.wastageM3, 1)}</strong>
              <span className={styles.flowSub}>
                {t('fellingReport.flow.wastageSub', { pct: pct(all.wastagePct), byProduct: m3(all.byProductM3, 1) })}
              </span>
            </li>
          </ol>

          <StatTiles
            label={t('ui.summary')}
            tiles={[
              {
                id: 'yield',
                label: t('fellingReport.kpi.yield'),
                value: pct(all.yieldPct),
                tone: tone(all.yieldPct),
                hint: t('fellingReport.kpi.yieldHint', { target: settings.yieldTargetPct }),
              },
              {
                id: 'wastage',
                label: t('fellingReport.kpi.wastage'),
                value: pct(all.wastagePct),
                hint: t('fellingReport.kpi.wastageHint'),
              },
              {
                id: 'recovered',
                label: t('fellingReport.kpi.recovered'),
                value: pct(all.wastageM3 ? (all.byProductM3 / all.wastageM3) * 100 : 0),
                hint: t('fellingReport.kpi.recoveredHint'),
              },
              {
                id: 'excluded',
                label: t('fellingReport.kpi.excluded'),
                value: excluded.length,
                tone: excluded.length ? 'warn' : 'ok',
                hint: t('fellingReport.kpi.excludedHint'),
                onClick: excluded.length ? () => setTab('runs') : undefined,
              },
            ]}
          />

          {excluded.length > 0 && (
            <div className={styles.attention}>
              <Callout tone="warn">
                <p className={styles.calloutTitle}>{t('fellingReport.excluded.title', { count: excluded.length })}</p>
                <ul className={styles.problems}>
                  {excluded.map((c) =>
                    c.check.ok ? null : (
                      <li key={c.run.orderId}>
                        <strong>{c.run.orderId}</strong>: {problem(c)}
                      </li>
                    ),
                  )}
                </ul>
              </Callout>
            </div>
          )}

          <Tabs
            label={t('ui.tabs')}
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'yield', label: t('fellingReport.tabs.yield') },
              { id: 'felling', label: t('fellingReport.tabs.felling'), count: felling.length },
              { id: 'runs', label: t('fellingReport.tabs.runs'), count: checked.length },
            ]}
          />

          {tab === 'yield' && (
            <>
              <div className={styles.groupBy}>
                <SelectField
                  label={t('fellingReport.groupBy')}
                  value={yieldBy}
                  onChange={(e) => setYieldBy(e.target.value as 'species' | 'machine')}
                  options={[
                    { value: 'species', label: t('fellingReport.col.species') },
                    { value: 'machine', label: t('fellingReport.col.machine') },
                  ]}
                />
              </div>
              <DataTable caption={t('fellingReport.tabs.yield')} minWidth={900}>
                <thead>
                  <tr>
                    <th scope="col">{t(`fellingReport.col.${yieldBy}`)}</th>
                    <th scope="col" className={tableStyles.num}>
                      {t('fellingReport.col.input')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('fellingReport.col.output')}
                    </th>
                    <th scope="col">{t('fellingReport.col.yield')}</th>
                    <th scope="col">{t('fellingReport.col.wastage')}</th>
                    <th scope="col" className={tableStyles.num}>
                      {t('fellingReport.col.byProduct')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {yieldGroups(counted, yieldBy).map((g) => (
                    <tr key={g.key} className={tone(g.yieldPct) === 'crit' ? tableStyles.rowCrit : undefined}>
                      <td>
                        <span className={tableStyles.strong}>{g.key}</span>
                        <span className={tableStyles.sub}>
                          {t('fellingReport.runsLogs', { runs: g.runs, logs: g.logs })}
                        </span>
                      </td>
                      <td className={tableStyles.num}>{m3(g.inputM3)}</td>
                      <td className={tableStyles.num}>{m3(g.outputM3)}</td>
                      <td>
                        <Badge tone={tone(g.yieldPct)}>{pct(g.yieldPct)}</Badge>
                      </td>
                      <td>
                        {pct(g.wastagePct)} · {m3(g.wastageM3)}
                        <span className={tableStyles.sub}>
                          {WASTAGE_KINDS.map(
                            (k) => `${t(`fellingReport.waste.${k}`)} ${formatNumber(g.wastage[k], locale, 2)}`,
                          ).join(' · ')}
                        </span>
                      </td>
                      <td className={tableStyles.num}>{m3(g.byProductM3)}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </>
          )}

          {tab === 'felling' && (
            <>
              <div className={styles.groupBy}>
                <SelectField
                  label={t('fellingReport.groupBy')}
                  value={fellBy}
                  onChange={(e) => setFellBy(e.target.value as 'site' | 'species' | 'permitRef')}
                  options={[
                    { value: 'site', label: t('fellingReport.col.site') },
                    { value: 'species', label: t('fellingReport.col.species') },
                    { value: 'permitRef', label: t('fellingReport.col.permitRef') },
                  ]}
                />
              </div>
              <DataTable caption={t('fellingReport.tabs.felling')} minWidth={720}>
                <thead>
                  <tr>
                    <th scope="col">{t(`fellingReport.col.${fellBy}`)}</th>
                    <th scope="col" className={tableStyles.num}>
                      {t('fellingReport.col.trees')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('fellingReport.col.logs')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('fellingReport.col.felledM3')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('fellingReport.col.perTree')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {fellingGroups(felling, fellBy).map((g) => (
                    <tr key={g.key}>
                      <td>
                        <span className={fellBy === 'permitRef' ? tableStyles.ref : tableStyles.strong}>{g.key}</span>
                        <span className={tableStyles.sub}>{g.sub}</span>
                      </td>
                      <td className={tableStyles.num}>{g.trees}</td>
                      <td className={tableStyles.num}>{g.logs}</td>
                      <td className={`${tableStyles.num} ${tableStyles.strong}`}>{m3(g.volumeM3)}</td>
                      <td className={tableStyles.num}>{m3(g.m3PerTree)}</td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </>
          )}

          {tab === 'runs' && (
            <DataTable caption={t('fellingReport.tabs.runs')} minWidth={900}>
              <thead>
                <tr>
                  <th scope="col">{t('fellingReport.col.run')}</th>
                  <th scope="col">{t('fellingReport.col.machine')}</th>
                  <th scope="col" className={tableStyles.num}>
                    {t('fellingReport.col.input')}
                  </th>
                  <th scope="col" className={tableStyles.num}>
                    {t('fellingReport.col.output')}
                  </th>
                  <th scope="col">{t('fellingReport.col.yield')}</th>
                  <th scope="col">{t('fellingReport.col.counted')}</th>
                </tr>
              </thead>
              <tbody>
                {checked.map((c) => (
                  <tr key={c.run.orderId} className={c.check.ok ? undefined : tableStyles.rowWarn}>
                    <td>
                      <span className={tableStyles.ref}>{c.run.orderId}</span>
                      <span className={tableStyles.sub}>
                        {formatDate(c.run.date, locale)} · {c.run.species}
                      </span>
                    </td>
                    <td>{c.run.machine}</td>
                    <td className={tableStyles.num}>
                      {m3(c.run.inputM3)}
                      <span className={tableStyles.sub}>{t(`fellingReport.bark.${c.run.inputBasis}`)}</span>
                    </td>
                    <td className={tableStyles.num}>
                      {m3(c.run.outputM3)}
                      <span className={tableStyles.sub}>{t(`fellingReport.bark.${c.run.outputBasis}`)}</span>
                    </td>
                    <td>{c.check.ok ? <Badge tone={tone(c.yieldPct)}>{pct(c.yieldPct)}</Badge> : '-'}</td>
                    <td className={styles.reasonCell}>
                      {c.check.ok ? (
                        <Badge tone="ok">{t('fellingReport.counted')}</Badge>
                      ) : (
                        <Fragment>
                          <Badge tone="warn">{t('fellingReport.leftOut')}</Badge>
                          <span className={tableStyles.sub}>{problem(c)}</span>
                        </Fragment>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          )}
        </>
      )}

      <p className={styles.rule}>{t('fellingReport.ruleNote')}</p>
    </PageBody>
  );
}
