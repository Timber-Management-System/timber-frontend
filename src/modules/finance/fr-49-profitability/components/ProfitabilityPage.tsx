'use client';

/**
 * FR-49 · S-10.4 Profitability: revenue, cost and margin by site, product and customer.
 *
 * Built so the question "where do we make or lose money?" is answered at a glance: the weakest
 * margins are listed first, each row is marked against the margin target, and a short callout
 * names what is below target. Cost comes from Costing (FR-46); labour in it from Wages (FR-47).
 */
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Meter } from '@/shared/components/ui/Meter';
import { PeriodSelect } from '@/shared/components/ui/PeriodSelect';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { Tabs } from '@/shared/components/ui/Tabs';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatLkr, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { loadProfitability, type ProfitabilityData } from '../api/profitability.api';
import {
  COST_PARTS,
  groupProfit,
  inPeriod,
  marginTone,
  targetFor,
  totals,
  type Dimension,
  type Period,
  type ProfitRow,
} from '../utils/profitability';

import { MarginTargetsDialog } from './MarginTargetsDialog';

import styles from './Profitability.module.css';

const DIMENSIONS: Dimension[] = ['site', 'product', 'customer'];

export function ProfitabilityPage() {
  const t = useT();
  const locale = useLocale();
  const today = companyToday();
  const { user } = useSession();
  const financeC = usePermission('invoices-payments', 'C');
  const financeA = usePermission('invoices-payments', 'A');
  const salesA = usePermission('customers-sales', 'A');
  const financeU = usePermission('invoices-payments', 'U');
  // Margins are commercially sensitive: finance, management/owner and auditors only.
  const canSee = financeC || financeA || salesA || user?.role === 'AUDITOR';

  const [data, setData] = useState<ProfitabilityData | null>(null);
  const [error, setError] = useState(false);
  const [period, setPeriod] = useState<Period>('QUARTER');
  const [by, setBy] = useState<Dimension>('site');
  const [editing, setEditing] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!canSee) return;
    let cancelled = false;
    loadProfitability()
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [canSee, version]);

  const lines = useMemo(() => (data ? inPeriod(data.lines, period, today) : []), [data, period, today]);

  if (!canSee) {
    return (
      <PageBody>
        <PageHeader title={t('profit.title')} />
        <EmptyState icon="lock" title={t('profit.private.title')} text={t('profit.private.text')} />
      </PageBody>
    );
  }

  const lkr = (n: number) => formatLkr(n, locale);
  const compact = (n: number) => formatLkr(n, locale, { compact: true });
  const settings = data?.settings ?? { targetPct: 25, floorPct: 12 };
  const sum = totals(lines);
  const rows = groupProfit(lines, by);
  const toneOf = (r: ProfitRow) => marginTone(r.marginPct, settings, r.species);
  const below = rows.filter((r) => toneOf(r) !== 'ok');
  /** Rows a little under their target, inside the "warn when below by" margin. */
  const near = (r: ProfitRow) => toneOf(r) === 'ok' && r.marginPct < targetFor(settings, r.species);
  const points = settings.warnWithinPts ?? 0;
  const pct = (n: number) => `${formatNumber(n, locale, 1)} %`;

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('profit.breadcrumb') }, { label: t('profit.title') }]}
        title={t('profit.title')}
        description={t('profit.description')}
        actions={
          financeU && (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              {t('profit.targets.title')}
            </Button>
          )
        }
      />
      {editing && <MarginTargetsDialog onClose={() => setEditing(false)} onSaved={() => setVersion((v) => v + 1)} />}

      <div className={styles.toolbar}>
        <PeriodSelect value={period} onChange={setPeriod} today={today} />
      </div>

      <div className={styles.attention}>
        <Callout tone="info">
          {t(points > 0 ? 'profit.targetNoteNear' : 'profit.targetNote', {
            target: settings.targetPct,
            floor: settings.floorPct,
            points,
          })}
          {Object.keys(settings.speciesTargets ?? {}).length > 0 && ` ${t('profit.speciesNote')}`}
        </Callout>
      </div>

      {!data && !error && <p className={styles.muted}>{t('common.loading')}</p>}
      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {data && lines.length === 0 && <EmptyState icon="chart" title={t('profit.empty')} text={t('profit.emptyHint')} />}

      {data && lines.length > 0 && (
        <>
          <StatTiles
            label={t('ui.summary')}
            tiles={[
              {
                id: 'revenue',
                label: t('profit.kpi.revenue'),
                value: compact(sum.revenue),
                hint: t('profit.kpi.revenueHint', { m3: formatNumber(sum.m3, locale, 2) }),
              },
              { id: 'cost', label: t('profit.kpi.cost'), value: compact(sum.cost), hint: t('profit.kpi.costHint') },
              {
                id: 'margin',
                label: t('profit.kpi.margin'),
                value: compact(sum.margin),
                hint: t('profit.kpi.perM3', { amount: lkr(sum.m3 ? sum.margin / sum.m3 : 0) }),
              },
              {
                id: 'pct',
                label: t('profit.kpi.pct'),
                value: pct(sum.marginPct),
                tone: marginTone(sum.marginPct, settings),
                hint: t('profit.kpi.pctHint', { target: settings.targetPct }),
              },
            ]}
          />

          <div className={styles.attention}>
            {below.length > 0 ? (
              <Callout tone={below.some((r) => toneOf(r) === 'crit') ? 'crit' : 'warn'}>
                {t(`profit.below.${by}`, {
                  count: below.length,
                  names: below
                    .slice(0, 3)
                    .map((r) => `${r.label} (${pct(r.marginPct)})`)
                    .join(', '),
                  target: settings.targetPct,
                })}
              </Callout>
            ) : (
              <Callout tone="ok">
                {rows.some(near)
                  ? t('profit.nearOk', { points })
                  : t(`profit.allOk.${by}`, { target: settings.targetPct })}
              </Callout>
            )}
          </div>

          <Tabs
            label={t('ui.tabs')}
            value={by}
            onChange={setBy}
            tabs={DIMENSIONS.map((d) => ({ id: d, label: t(`profit.by.${d}`) }))}
          />

          <DataTable caption={t(`profit.by.${by}`)} minWidth={820}>
            <thead>
              <tr>
                <th scope="col">{t(`profit.col.${by}`)}</th>
                <th scope="col" className={tableStyles.num}>
                  {t('profit.col.m3')}
                </th>
                <th scope="col" className={tableStyles.num}>
                  {t('profit.col.revenue')}
                </th>
                <th scope="col" className={tableStyles.num}>
                  {t('profit.col.cost')}
                </th>
                <th scope="col" className={tableStyles.num}>
                  {t('profit.col.margin')}
                </th>
                <th scope="col">{t('profit.col.pct')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const tone = toneOf(r);
                return (
                  <tr
                    key={r.key}
                    className={
                      tone === 'crit' ? tableStyles.rowCrit : tone === 'warn' ? tableStyles.rowWarn : undefined
                    }
                  >
                    <td>
                      <span className={tableStyles.strong}>{r.label}</span>
                      <span className={tableStyles.sub}>
                        {by === 'customer' ? `${r.key} · ` : ''}
                        {t('profit.lines', { count: r.lines })}
                      </span>
                    </td>
                    <td className={tableStyles.num}>{formatNumber(r.m3, locale, 2)}</td>
                    <td className={tableStyles.num}>{lkr(r.revenue)}</td>
                    <td className={tableStyles.num}>{lkr(r.cost)}</td>
                    <td className={`${tableStyles.num} ${tableStyles.strong}`}>{lkr(r.margin)}</td>
                    <td>
                      <Badge tone={tone}>{pct(r.marginPct)}</Badge>
                      <span className={tableStyles.sub}>{t(`profit.tone.${near(r) ? 'near' : tone}`)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{t('profit.total')}</th>
                <td className={tableStyles.num}>{formatNumber(sum.m3, locale, 2)}</td>
                <td className={tableStyles.num}>{lkr(sum.revenue)}</td>
                <td className={tableStyles.num}>{lkr(sum.cost)}</td>
                <td className={`${tableStyles.num} ${tableStyles.strong}`}>{lkr(sum.margin)}</td>
                <td>
                  <Badge tone={marginTone(sum.marginPct, settings)}>{pct(sum.marginPct)}</Badge>
                </td>
              </tr>
            </tfoot>
          </DataTable>

          <section className={styles.breakdown} aria-labelledby="profit-cost-heading">
            <h2 id="profit-cost-heading" className={styles.h2}>
              {t('profit.costs.title')}
            </h2>
            <p className={styles.muted}>{t('profit.costs.text')}</p>
            <ul className={styles.parts}>
              {COST_PARTS.map((p) => (
                <li key={p}>
                  <span className={styles.partLabel}>{t(`profit.part.${p}`)}</span>
                  <Meter
                    value={sum.parts[p]}
                    max={sum.cost}
                    label={t(`profit.part.${p}`)}
                    valueText={`${lkr(sum.parts[p])} · ${pct(sum.cost ? (sum.parts[p] / sum.cost) * 100 : 0)}`}
                    warnAt={101}
                    critAt={101}
                  />
                </li>
              ))}
            </ul>
            <p className={styles.links}>
              <Link href="/finance/costing">{t('profit.costs.costingLink')}</Link>
              <Link href="/finance/wages">{t('profit.costs.wagesLink')}</Link>
            </p>
          </section>
        </>
      )}

      <p className={styles.rule}>{t('profit.ruleNote')}</p>
    </PageBody>
  );
}
