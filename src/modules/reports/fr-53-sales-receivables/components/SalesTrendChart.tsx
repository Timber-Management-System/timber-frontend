'use client';

/** FR-53 · Sales per month as bars (one series), with the same numbers in a table for screen readers. */
import { formatLkr } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { TrendPoint } from '../utils/report';

import styles from './SalesReport.module.css';

export function SalesTrendChart({ points }: { points: TrendPoint[] }) {
  const t = useT();
  const locale = useLocale();
  const max = Math.max(...points.map((p) => p.sales), 1);
  const month = (m: string) =>
    new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale, { month: 'short', year: '2-digit' }).format(
      new Date(`${m}-01T00:00:00`),
    );
  const best = points.reduce<TrendPoint | null>((a, p) => (p.sales > 0 && (!a || p.sales > a.sales) ? p : a), null);

  return (
    <figure className={styles.chart}>
      <div className={styles.bars} aria-hidden="true">
        {points.map((p) => {
          const label = `${month(p.month)}: ${formatLkr(p.sales, locale)}`;
          return (
            <div key={p.month} className={styles.barCol} title={label}>
              <span className={styles.barValue}>
                {p === best || points.length <= 4 ? formatLkr(p.sales, locale, { compact: true }) : ''}
              </span>
              <div className={styles.barTrack}>
                <div
                  className={styles.bar}
                  style={{ height: p.sales > 0 ? `${Math.max((p.sales / max) * 100, 2)}%` : 0 }}
                />
              </div>
              <span className={styles.barLabel}>{month(p.month)}</span>
            </div>
          );
        })}
      </div>
      <table className="sr-only">
        <caption>{t('salesReport.trend.title')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('salesReport.trend.month')}</th>
            <th scope="col">{t('salesReport.col.sales')}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.month}>
              <th scope="row">{month(p.month)}</th>
              <td>{formatLkr(p.sales, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className={styles.muted}>{t('salesReport.trend.note')}</figcaption>
    </figure>
  );
}
