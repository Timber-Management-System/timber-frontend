'use client';

/**
 * FR-50 · S-11.2 Permit utilisation & expiry report.
 *
 * Two questions, two tabs:
 *   Utilisation: how much of each permit's quota is used, and what happens at the current felling
 *                rate (runs out before expiry, or quota left unused when it expires)?
 *   Expiry:      which licences and permits expire soon (same bands as FR-07 alerts)?
 */
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { daysRemaining, thresholdFor } from '@/modules/licence-permit/fr-07-expiry-alerts';
import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Meter } from '@/shared/components/ui/Meter';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Tabs } from '@/shared/components/ui/Tabs';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import {
  downloadPermitReport,
  loadPermitReport,
  type PermitReportData,
  type PermitReportFormat,
} from '../api/permit-report.api';
import {
  NEAR_FULL_PERCENT,
  OUTLOOK_ORDER,
  utilisationRows,
  utilisationSummary,
  type Outlook,
  type UtilisationRow,
} from '../utils/utilization';

import styles from './PermitUtilization.module.css';

const OUTLOOK_TONE: Record<Outlook, BadgeTone> = {
  RUNS_OUT_FIRST: 'warn',
  USED_UP: 'crit',
  UNDERUSED: 'warn',
  ON_TRACK: 'ok',
  CLOSED: 'neutral',
};

/** Where a permit or licence number leads: its own register, searched for it when the page supports ?q=. */
const fellingPermitHref = (reference: string) => `/licence-permit/felling-permit?q=${encodeURIComponent(reference)}`;
const DOCUMENT_PAGES = {
  COMPANY_LICENCE: '/licence-permit/company-licence',
  TRANSPORT_PERMIT: '/licence-permit/transport-permit',
} as const;
function documentHref(kind: string, reference: string): string {
  return kind in DOCUMENT_PAGES ? DOCUMENT_PAGES[kind as keyof typeof DOCUMENT_PAGES] : fellingPermitHref(reference);
}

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

export function PermitUtilizationPage() {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const [data, setData] = useState<PermitReportData | null>(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<'usage' | 'expiry'>('usage');
  const [outlook, setOutlook] = useState<'' | Outlook>('');
  const [query, setQuery] = useState('');
  const [downloading, setDownloading] = useState<PermitReportFormat | null>(null);
  const [downloadError, setDownloadError] = useState(false);

  async function download(format: PermitReportFormat) {
    setDownloading(format);
    setDownloadError(false);
    try {
      const file = await downloadPermitReport(format);
      saveFile(file.blob, file.fileName);
    } catch {
      setDownloadError(true);
    } finally {
      setDownloading(null);
    }
  }

  useEffect(() => {
    let cancelled = false;
    loadPermitReport()
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const m3 = (n: number) => `${formatNumber(n, locale, 1)} m³`;
  const date = (iso: string) => formatDate(iso, locale);
  const rows = data ? utilisationRows(data.permits, data.entries, today) : [];
  const sum = utilisationSummary(rows);
  const docs = (data?.documents ?? [])
    .filter((d) => d.status === 'ACTIVE')
    .map((d) => ({ ...d, days: daysRemaining(d.expiresOn, today) }))
    .sort((a, b) => a.days - b.days);
  const expiringSoon = docs.filter((d) => d.days <= 30);

  const q = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) =>
      (!outlook || r.outlook === outlook) &&
      (!q || [r.permit.reference, r.permit.siteName, ...r.permit.species].some((v) => v.toLowerCase().includes(q))),
  );
  const needsAction = rows.filter((r) => r.outlook === 'RUNS_OUT_FIRST' || r.outlook === 'USED_UP');

  function explain(r: UtilisationRow): string {
    switch (r.outlook) {
      case 'RUNS_OUT_FIRST':
        return t('permitReport.explain.RUNS_OUT_FIRST', {
          date: date(r.runsOutOn ?? today),
          days: r.daysEarly,
        });
      case 'USED_UP':
        return t('permitReport.explain.USED_UP');
      case 'UNDERUSED':
        return t('permitReport.explain.UNDERUSED', { m3: m3(r.projectedUnusedM3) });
      case 'CLOSED':
        return t(`permitReport.explain.CLOSED_${r.permit.status === 'SUSPENDED' ? 'SUSPENDED' : 'EXPIRED'}`, {
          m3: m3(r.remainingM3),
        });
      default:
        return t('permitReport.explain.ON_TRACK');
    }
  }

  function band(days: number): { tone: BadgeTone; key: string } {
    const th = thresholdFor(days);
    if (th === 'EXPIRED') return { tone: 'crit', key: 'expired' };
    if (th === 7) return { tone: 'crit', key: 'd7' };
    if (th === 14) return { tone: 'warn', key: 'd14' };
    if (th === 30) return { tone: 'warn', key: 'd30' };
    return { tone: 'ok', key: 'valid' };
  }

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('permitReport.breadcrumb'), href: '/reports' }, { label: t('permitReport.title') }]}
        title={t('permitReport.title')}
        description={t('permitReport.description')}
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
                {t(`permitReport.download.${format}`)}
              </Button>
            ))}
            <Link className={buttonClassName({ variant: 'secondary' })} href="/licence-permit/expiry-alerts">
              {t('permitReport.toAlerts')}
            </Link>
            <Link className={buttonClassName({ variant: 'secondary' })} href="/licence-permit/quota-tracking">
              {t('permitReport.toQuota')}
            </Link>
          </>
        }
      />

      {!data && !error && <p className={styles.muted}>{t('common.loading')}</p>}
      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {downloadError && <Callout tone="crit">{t('permitReport.download.error')}</Callout>}

      {data && (
        <>
          <StatTiles
            label={t('ui.summary')}
            tiles={[
              {
                id: 'used',
                label: t('permitReport.kpi.used'),
                value: `${formatNumber(sum.usedPct, locale, 1)} %`,
                hint: t('permitReport.kpi.usedHint', {
                  used: m3(sum.used),
                  allocated: m3(sum.allocated),
                  count: sum.activePermits,
                }),
                tone: sum.usedPct >= NEAR_FULL_PERCENT ? 'warn' : 'neutral',
              },
              {
                id: 'near',
                label: t('permitReport.kpi.nearFull'),
                value: sum.nearFull,
                hint: t('permitReport.kpi.nearFullHint', { pct: NEAR_FULL_PERCENT }),
                tone: sum.nearFull ? 'warn' : 'ok',
              },
              {
                id: 'unused',
                label: t('permitReport.kpi.unused'),
                value: m3(sum.atRiskUnusedM3),
                hint: t('permitReport.kpi.unusedHint'),
                tone: sum.atRiskUnusedM3 > 0 ? 'warn' : 'ok',
              },
              {
                id: 'expiring',
                label: t('permitReport.kpi.expiring'),
                value: expiringSoon.length,
                hint: t('permitReport.kpi.expiringHint'),
                tone: expiringSoon.some((d) => d.days <= 7) ? 'crit' : expiringSoon.length ? 'warn' : 'ok',
                onClick: () => setTab('expiry'),
              },
            ]}
          />

          {needsAction.length > 0 && (
            <div className={styles.attention}>
              <Callout tone="warn">
                {t('permitReport.attention', {
                  count: needsAction.length,
                  refs: needsAction.map((r) => r.permit.reference).join(', '),
                })}
              </Callout>
            </div>
          )}

          <Tabs
            label={t('ui.tabs')}
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'usage', label: t('permitReport.tabs.usage'), count: rows.length },
              { id: 'expiry', label: t('permitReport.tabs.expiry'), count: expiringSoon.length },
            ]}
          />

          {tab === 'usage' && (
            <>
              <FilterBar
                search={{
                  label: t('common.search'),
                  value: query,
                  onChange: setQuery,
                  placeholder: t('permitReport.search'),
                }}
                onClear={
                  query || outlook
                    ? () => {
                        setQuery('');
                        setOutlook('');
                      }
                    : undefined
                }
                clearLabel={t('ui.clearFilters')}
                summary={t('ui.showing', { count: shown.length, total: rows.length })}
              >
                <SelectField
                  label={t('permitReport.col.outlook')}
                  value={outlook}
                  placeholder={t('common.all')}
                  onChange={(e) => setOutlook(e.target.value as '' | Outlook)}
                  options={OUTLOOK_ORDER.map((o) => ({ value: o, label: t(`permitReport.outlook.${o}`) }))}
                />
              </FilterBar>
              {shown.length === 0 ? (
                <EmptyState icon="file" title={t('permitReport.empty')} text={t('permitReport.emptyHint')} />
              ) : (
                <DataTable caption={t('permitReport.tabs.usage')} minWidth={960}>
                  <thead>
                    <tr>
                      <th scope="col">{t('permitReport.col.permit')}</th>
                      <th scope="col">{t('permitReport.col.validUntil')}</th>
                      <th scope="col" className={styles.meterCol}>
                        {t('permitReport.col.used')}
                      </th>
                      <th scope="col" className={tableStyles.num}>
                        {t('permitReport.col.remaining')}
                      </th>
                      <th scope="col">{t('permitReport.col.outlook')}</th>
                      <th scope="col">{t('permitReport.col.lastFelling')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr
                        key={r.permit.id}
                        className={
                          r.outlook === 'USED_UP'
                            ? tableStyles.rowCrit
                            : r.outlook === 'RUNS_OUT_FIRST'
                              ? tableStyles.rowWarn
                              : undefined
                        }
                      >
                        <td>
                          <Link className={tableStyles.ref} href={fellingPermitHref(r.permit.reference)}>
                            {r.permit.reference}
                          </Link>
                          <span className={tableStyles.sub}>
                            {r.permit.siteName} · {r.permit.species.join(', ')}
                          </span>
                        </td>
                        <td>
                          {date(r.permit.validUntil)}
                          <span className={tableStyles.sub}>
                            {r.daysLeft < 0
                              ? t('permitReport.expiredAgo', { days: -r.daysLeft })
                              : t('permitReport.daysLeft', { days: r.daysLeft })}
                          </span>
                        </td>
                        <td className={styles.meterCol}>
                          <Meter
                            value={r.permit.usedM3}
                            max={r.permit.allocatedM3}
                            label={t('permitReport.meterLabel', { ref: r.permit.reference })}
                            valueText={`${formatNumber(r.permit.usedM3, locale, 1)} / ${m3(r.permit.allocatedM3)} · ${formatNumber(r.usedPct, locale, 0)} %`}
                            warnAt={NEAR_FULL_PERCENT}
                          />
                        </td>
                        <td className={`${tableStyles.num} ${tableStyles.strong}`}>{m3(r.remainingM3)}</td>
                        <td className={styles.outlookCell}>
                          <Badge tone={OUTLOOK_TONE[r.outlook]}>{t(`permitReport.outlook.${r.outlook}`)}</Badge>
                          <span className={tableStyles.sub}>{explain(r)}</span>
                        </td>
                        <td>
                          {r.lastFelling ? date(r.lastFelling) : t('permitReport.none')}
                          {r.blockedAttempts > 0 && (
                            <span className={tableStyles.sub}>
                              {t('permitReport.blocked', { count: r.blockedAttempts })}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              )}
            </>
          )}

          {tab === 'expiry' && (
            <DataTable caption={t('permitReport.tabs.expiry')} minWidth={760}>
              <thead>
                <tr>
                  <th scope="col">{t('permitReport.col.document')}</th>
                  <th scope="col">{t('permitReport.col.holder')}</th>
                  <th scope="col">{t('permitReport.col.expires')}</th>
                  <th scope="col">{t('permitReport.col.status')}</th>
                </tr>
              </thead>
              <tbody>
                {docs.map((d) => {
                  const b = band(d.days);
                  return (
                    <tr key={d.id} className={b.tone === 'crit' ? tableStyles.rowCrit : undefined}>
                      <td>
                        <Link className={tableStyles.ref} href={documentHref(d.kind, d.reference)}>
                          {d.reference}
                        </Link>
                        <span className={tableStyles.sub}>{t(`permitReport.kind.${d.kind}`)}</span>
                      </td>
                      <td>{d.holder}</td>
                      <td>
                        {date(d.expiresOn)}
                        <span className={tableStyles.sub}>
                          {d.days < 0
                            ? t('permitReport.expiredAgo', { days: -d.days })
                            : t('permitReport.daysLeft', { days: d.days })}
                        </span>
                      </td>
                      <td>
                        <Badge tone={b.tone}>{t(`permitReport.band.${b.key}`)}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </DataTable>
          )}
        </>
      )}

      <p className={styles.rule}>{t('permitReport.ruleNote')}</p>
    </PageBody>
  );
}
