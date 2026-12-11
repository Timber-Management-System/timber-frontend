'use client';

/**
 * FR-54 · S-19.8 Audit pack: a printable summary for a regulator or auditor (WR-07: print or
 * save as PDF from the browser). Covers one permit or all permits.
 */
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';
import { PrintButton, PrintSheet } from '@/web-requirements/wr-07-printing';

import { loadTraceability, type TraceabilityData } from '../api/traceability.api';
import { brokenLogs, buildGraph, KIND_ORDER, reconcileAll, trace } from '../utils/trace';

import { RECON_TONE } from './TraceabilityAuditPage';
import styles from './Traceability.module.css';

export function AuditPackPage() {
  return (
    <Suspense fallback={null}>
      <AuditPack />
    </Suspense>
  );
}

function AuditPack() {
  const t = useT();
  const locale = useLocale();
  const { user } = useSession();
  const scope = useSearchParams().get('permit') ?? '';
  const [data, setData] = useState<TraceabilityData | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    loadTraceability().then(setData, () => setError(true));
  }, []);

  const graph = useMemo(() => buildGraph(data?.nodes ?? []), [data]);
  const rows = useMemo(() => {
    const all = reconcileAll(graph, data?.tolerancePercent);
    return scope ? all.filter((r) => r.permit.id === scope) : all;
  }, [graph, data, scope]);
  const broken = scope ? [] : brokenLogs(graph);
  const m3 = (n: number) => formatNumber(n, locale, 2);
  const scopeLabel = scope || t('traceAudit.share.allPermits');
  const back = `/reports/traceability-audit${scope ? `?permit=${encodeURIComponent(scope)}` : ''}`;

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[
          { label: t('traceAudit.breadcrumb'), href: '/reports' },
          { label: t('traceAudit.title'), href: back },
          { label: t('traceAudit.pack.title') },
        ]}
        title={t('traceAudit.pack.title')}
        description={t('traceAudit.pack.text')}
        actions={
          <>
            <Link className={buttonClassName({ variant: 'ghost' })} href={back}>
              {t('common.back')}
            </Link>
            <PrintButton label={t('ui.printOrPdf')} disabled={!data} />
          </>
        }
      />

      {!data && !error && <p className={styles.muted}>{t('common.loading')}</p>}
      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {data && (
        <PrintSheet title={t('traceAudit.pack.title')}>
          <header className={styles.packHead}>
            <div>
              <p className={styles.packEyebrow}>TimberTrack</p>
              <h2 className={styles.packTitle}>{t('traceAudit.pack.title')}</h2>
            </div>
            <dl className={styles.packMeta}>
              <dt>{t('traceAudit.pack.scope')}</dt>
              <dd>{scopeLabel}</dd>
              <dt>{t('traceAudit.pack.generated')}</dt>
              <dd>{formatDate(companyToday(), locale)}</dd>
              <dt>{t('traceAudit.pack.by')}</dt>
              <dd>{user?.fullName}</dd>
              <dt>{t('traceAudit.pack.tolerance')}</dt>
              <dd>{data.tolerancePercent} %</dd>
            </dl>
          </header>

          <h3 className={styles.packH3}>{t('traceAudit.pack.s1')}</h3>
          <table className={styles.packTable}>
            <thead>
              <tr>
                <th scope="col">{t('traceAudit.recon.permit')}</th>
                <th scope="col">{t('traceAudit.recon.quota')}</th>
                <th scope="col">{t('traceAudit.recon.felled')}</th>
                <th scope="col">{t('traceAudit.recon.received')}</th>
                <th scope="col">{t('traceAudit.recon.output')}</th>
                <th scope="col">{t('traceAudit.pack.sold')}</th>
                <th scope="col" className={styles.packStatus}>
                  {t('traceAudit.recon.status')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.permit.id}>
                  <th scope="row">{r.permit.id}</th>
                  <td>{m3(r.quotaM3)}</td>
                  <td>{m3(r.felledM3)}</td>
                  <td>{m3(r.receivedM3)}</td>
                  <td>{m3(r.outputM3)}</td>
                  <td>{m3(r.soldM3)}</td>
                  <td className={styles.packStatus}>
                    <Badge tone={RECON_TONE[r.status]}>{t(`traceAudit.status.${r.status}`)}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={styles.packNote}>{t('traceAudit.pack.unit')}</p>

          <h3 className={styles.packH3}>{t('traceAudit.pack.s2')}</h3>
          <table className={styles.packTable}>
            <thead>
              <tr>
                <th scope="col">{t('traceAudit.recon.permit')}</th>
                {KIND_ORDER.slice(1).map((k) => (
                  <th scope="col" key={k}>
                    {t(`traceAudit.kind.${k}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const chain = trace(graph, r.permit).chain;
                return (
                  <tr key={r.permit.id}>
                    <th scope="row">{r.permit.id}</th>
                    {KIND_ORDER.slice(1).map((k) => (
                      <td key={k}>{chain[k].length}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>

          <h3 className={styles.packH3}>{t('traceAudit.pack.s3')}</h3>
          <ul className={styles.packList}>
            {rows
              .filter((r) => r.status !== 'RECONCILED')
              .map((r) => (
                <li key={r.permit.id}>
                  <strong>{r.permit.id}</strong>: {t(`traceAudit.status.${r.status}`)}
                  {!r.transport.ok && ` – ${t(r.transport.messageKey, r.transport.params)}`}
                  {r.inTransitM3 > 0 && ` – ${t('traceAudit.recon.inTransit', { m3: m3(r.inTransitM3) })}`}
                </li>
              ))}
            {broken.length > 0 && (
              <li>{t('traceAudit.brokenAll', { count: broken.length, ids: broken.map((b) => b.label).join(', ') })}</li>
            )}
            {rows.every((r) => r.status === 'RECONCILED') && broken.length === 0 && (
              <li>{t('traceAudit.pack.none')}</li>
            )}
          </ul>

          <p className={styles.packNote}>{t('traceAudit.ruleNote')}</p>

          <div className={styles.signatures}>
            <div>
              <span className={styles.signLine} />
              {t('traceAudit.pack.preparedBy')}
            </div>
            <div>
              <span className={styles.signLine} />
              {t('traceAudit.pack.reviewedBy')}
            </div>
          </div>
        </PrintSheet>
      )}
    </PageBody>
  );
}
