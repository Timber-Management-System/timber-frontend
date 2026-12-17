'use client';

/**
 * FR-54 · S-11.6 / S-19.1–S-19.9 Traceability & audit.
 *
 *   Trace any record (permit, tree, log, production order, batch, invoice or customer) backward to
 *   its tree and permit and forward to the customers (BR-03); reconcile each permit's volumes from
 *   quota to sale (S-19.5, BR-11 tolerance); share a read-only link with a regulator (S-19.7/9);
 *   print the audit pack (S-19.8).
 *
 * Read-only for everyone: corrections are made in the source screens as logged adjustments (BR-09).
 * Based on the first FR-54 layout by Yasara Sewmini (#58).
 */
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { HelpTip } from '@/shared/components/ui/HelpTip';
import { Icon } from '@/shared/components/ui/Icon';
import { Tabs } from '@/shared/components/ui/Tabs';
import { TextField } from '@/shared/components/ui/TextField';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { companyToday, toCompanyDate } from '@/shared/lib/dates';
import { formatDate, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import {
  listSharedLinks,
  loadTraceability,
  revokeSharedLink,
  type SharedLink,
  type TraceabilityData,
} from '../api/traceability.api';
import { brokenLogs, buildGraph, findNode, reconcileAll, trace, type ReconStatus } from '../utils/trace';

import { ShareLinkDialog } from './ShareLinkDialog';
import { TraceChain } from './TraceChain';
import styles from './Traceability.module.css';

export const RECON_TONE: Record<ReconStatus, BadgeTone> = {
  RECONCILED: 'ok',
  IN_TRANSIT: 'neutral',
  INVESTIGATION: 'warn',
  OVER_QUOTA: 'crit',
};

export function TraceabilityAuditPage() {
  return (
    <Suspense fallback={null}>
      <TraceabilityAudit />
    </Suspense>
  );
}

function TraceabilityAudit() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useSession();
  const permitsA = usePermission('licences-permits', 'A');
  const salesA = usePermission('customers-sales', 'A');
  const canShare = (permitsA || salesA) && user?.role !== 'AUDITOR';
  const scopePermit = params.get('permit') ?? '';

  const [data, setData] = useState<TraceabilityData | null>(null);
  const [links, setLinks] = useState<SharedLink[]>([]);
  const [error, setError] = useState(false);
  const [input, setInput] = useState(params.get('trace') ?? scopePermit);
  const [query, setQuery] = useState(params.get('trace') ?? scopePermit);
  const [tab, setTab] = useState<'recon' | 'links'>('recon');
  const [sharing, setSharing] = useState(false);
  const [revoking, setRevoking] = useState<SharedLink | null>(null);
  const [message, setMessage] = useState('');

  const reloadLinks = useCallback(() => {
    if (canShare) listSharedLinks().then(setLinks, () => setLinks([]));
  }, [canShare]);

  useEffect(() => {
    let cancelled = false;
    loadTraceability()
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(reloadLinks, [reloadLinks]);

  const graph = useMemo(() => buildGraph(data?.nodes ?? []), [data]);
  const found = query ? findNode(graph, query) : undefined;
  const result = found ? trace(graph, found) : null;
  const recon = useMemo(() => {
    const rows = reconcileAll(graph, data?.tolerancePercent);
    return scopePermit ? rows.filter((r) => r.permit.id === scopePermit) : rows;
  }, [graph, data, scopePermit]);
  const broken = useMemo(() => brokenLogs(graph), [graph]);
  const examples = useMemo(() => {
    const pick = (kind: string) => data?.nodes.find((n) => n.kind === kind)?.id;
    return [pick('INVOICE'), pick('LOG'), pick('PERMIT')].filter(Boolean) as string[];
  }, [data]);

  const m3 = (n: number) => formatNumber(n, locale, 2);
  const today = companyToday();

  function traceFrom(id: string) {
    setInput(id);
    setQuery(id);
    const next = new URLSearchParams(params.toString());
    next.set('trace', id);
    router.replace(`?${next.toString()}`, { scroll: false });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (input.trim()) traceFrom(input.trim());
  }

  const linkStatus = (l: SharedLink): { tone: BadgeTone; key: string } =>
    l.revokedAt
      ? { tone: 'neutral', key: 'revoked' }
      : l.expiresOn < today
        ? { tone: 'neutral', key: 'expired' }
        : { tone: 'ok', key: 'active' };

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[{ label: t('traceAudit.breadcrumb'), href: '/reports' }, { label: t('traceAudit.title') }]}
        title={t('traceAudit.title')}
        description={t('traceAudit.description')}
        actions={
          <>
            {canShare && (
              <Button variant="secondary" leftIcon={<Icon name="shield" />} onClick={() => setSharing(true)}>
                {t('traceAudit.share.action')}
              </Button>
            )}
            <Link
              className={buttonClassName({ variant: 'primary' })}
              href={`/reports/traceability-audit/pack${scopePermit ? `?permit=${encodeURIComponent(scopePermit)}` : ''}`}
            >
              {t('traceAudit.pack.action')}
            </Link>
          </>
        }
      />

      <div className={styles.notices}>
        <Callout tone="info">{t('traceAudit.readOnly')}</Callout>
        {scopePermit && (
          <Callout tone="info">
            {t('traceAudit.scoped', { permit: scopePermit })}{' '}
            <Link href="/reports/traceability-audit">{t('traceAudit.showAll')}</Link>
          </Callout>
        )}
        {message && <Callout tone="ok">{message}</Callout>}
      </div>

      {!data && !error && <p className={styles.muted}>{t('common.loading')}</p>}
      {error && <Callout tone="crit">{t('common.loadError')}</Callout>}

      {data && (
        <>
          <section className={styles.panel} aria-labelledby="trace-heading">
            <h2 id="trace-heading" className={styles.h2}>
              {t('traceAudit.trace.title')} <HelpTip label={t('ui.whatIsThis')}>{t('traceAudit.trace.help')}</HelpTip>
            </h2>
            <form className={styles.traceForm} onSubmit={onSubmit} role="search">
              <TextField
                label={t('traceAudit.trace.label')}
                hint={t('traceAudit.trace.hint')}
                icon="search"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={t('traceAudit.trace.placeholder')}
              />
              <Button type="submit">{t('traceAudit.trace.action')}</Button>
            </form>
            {examples.length > 0 && (
              <p className={styles.examples}>
                {t('traceAudit.trace.examples')}{' '}
                {examples.map((id) => (
                  <button key={id} type="button" className={styles.chip} onClick={() => traceFrom(id)}>
                    {id}
                  </button>
                ))}
              </p>
            )}

            <div aria-live="polite">
              {query && !found && <Callout tone="warn">{t('traceAudit.trace.notFound', { query })}</Callout>}
              {result && (
                <>
                  <p className={styles.traceSummary}>
                    {t('traceAudit.trace.summary', {
                      id: result.start.label,
                      kind: t(`traceAudit.kind.${result.start.kind}`).toLowerCase(),
                      back: result.backward,
                      forward: result.forward,
                    })}
                  </p>
                  {result.broken.length > 0 && (
                    <Callout tone="crit">
                      {t('traceAudit.trace.broken', { ids: result.broken.map((b) => b.label).join(', ') })}
                    </Callout>
                  )}
                  <TraceChain result={result} onPick={traceFrom} />
                </>
              )}
            </div>
          </section>

          {broken.length > 0 && !scopePermit && (
            <div className={styles.notices}>
              <Callout tone="crit">
                {t('traceAudit.brokenAll', { count: broken.length, ids: broken.map((b) => b.label).join(', ') })}
              </Callout>
            </div>
          )}

          <Tabs
            label={t('ui.tabs')}
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'recon', label: t('traceAudit.recon.title'), count: recon.length },
              ...(canShare
                ? [
                    {
                      id: 'links' as const,
                      label: t('traceAudit.links.title'),
                      count: links.filter((l) => linkStatus(l).key === 'active').length,
                    },
                  ]
                : []),
            ]}
          />

          {tab === 'recon' && (
            <>
              <p className={styles.muted}>{t('traceAudit.recon.text', { tolerance: data.tolerancePercent })}</p>
              {recon.some((r) => !r.transport.ok || r.status === 'OVER_QUOTA') && (
                <div className={styles.notices}>
                  <Callout tone="warn">
                    <ul className={styles.issueList}>
                      {recon
                        .filter((r) => !r.transport.ok || r.status === 'OVER_QUOTA')
                        .map((r) => (
                          <li key={r.permit.id}>
                            <strong>{r.permit.label}</strong>:{' '}
                            {r.status === 'OVER_QUOTA'
                              ? t('traceAudit.recon.overQuota', { felled: m3(r.felledM3), quota: m3(r.quotaM3) })
                              : !r.transport.ok && t(r.transport.messageKey, r.transport.params)}
                          </li>
                        ))}
                    </ul>
                  </Callout>
                </div>
              )}
              <DataTable caption={t('traceAudit.recon.title')} minWidth={900}>
                <thead>
                  <tr>
                    <th scope="col">{t('traceAudit.recon.permit')}</th>
                    <th scope="col" className={tableStyles.num}>
                      {t('traceAudit.recon.quota')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('traceAudit.recon.felled')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('traceAudit.recon.received')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('traceAudit.recon.sawn')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('traceAudit.recon.output')}
                    </th>
                    <th scope="col" className={tableStyles.num}>
                      {t('traceAudit.recon.difference')}
                    </th>
                    <th scope="col">{t('traceAudit.recon.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {recon.map((r) => (
                    <tr
                      key={r.permit.id}
                      className={
                        r.status === 'OVER_QUOTA'
                          ? tableStyles.rowCrit
                          : r.status === 'INVESTIGATION'
                            ? tableStyles.rowWarn
                            : undefined
                      }
                    >
                      <td>
                        <button
                          type="button"
                          className={styles.refBtn}
                          onClick={() => traceFrom(r.permit.id)}
                          title={t('traceAudit.trace.traceFrom', { id: r.permit.label })}
                        >
                          {r.permit.label}
                        </button>
                        <span className={tableStyles.sub}>{r.permit.sub}</span>
                      </td>
                      <td className={tableStyles.num}>{m3(r.quotaM3)}</td>
                      <td className={tableStyles.num}>{m3(r.felledM3)}</td>
                      <td className={tableStyles.num}>
                        {m3(r.receivedM3)}
                        {r.inTransitM3 > 0 && (
                          <span className={tableStyles.sub}>
                            {t('traceAudit.recon.inTransit', { m3: m3(r.inTransitM3) })}
                          </span>
                        )}
                      </td>
                      <td className={tableStyles.num}>{m3(r.sawnInputM3)}</td>
                      <td className={tableStyles.num}>
                        {m3(r.outputM3)}
                        <span className={tableStyles.sub}>
                          {t('traceAudit.recon.soldYard', { sold: m3(r.soldM3), yard: m3(r.inYardM3) })}
                        </span>
                      </td>
                      <td className={`${tableStyles.num} ${r.transport.ok ? '' : tableStyles.strong}`}>
                        {r.transportDiffM3 > 0 ? '+' : ''}
                        {m3(r.transportDiffM3)}
                        {!r.transport.ok && (
                          <span className={tableStyles.sub}>{`${r.transport.params?.percent} %`}</span>
                        )}
                      </td>
                      <td className={styles.statusCell}>
                        <Badge tone={RECON_TONE[r.status]}>{t(`traceAudit.status.${r.status}`)}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </>
          )}

          {tab === 'links' && canShare && (
            <>
              <p className={styles.muted}>{t('traceAudit.links.text')}</p>
              {links.length === 0 ? (
                <EmptyState icon="shield" title={t('traceAudit.links.empty')} text={t('traceAudit.links.emptyHint')} />
              ) : (
                <DataTable caption={t('traceAudit.links.title')} minWidth={820}>
                  <thead>
                    <tr>
                      <th scope="col">{t('traceAudit.share.recipient')}</th>
                      <th scope="col">{t('traceAudit.share.scope')}</th>
                      <th scope="col">{t('traceAudit.links.expires')}</th>
                      <th scope="col">{t('traceAudit.links.createdBy')}</th>
                      <th scope="col">
                        <span className="sr-only">{t('common.actions')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {links.map((l) => {
                      const s = linkStatus(l);
                      return (
                        <tr key={l.id}>
                          <td>
                            <span className={tableStyles.strong}>{l.recipient}</span>
                            <span className={tableStyles.sub}>{l.email}</span>
                          </td>
                          <td>
                            {l.scope === 'ALL' ? (
                              t('traceAudit.share.allPermits')
                            ) : (
                              <span className={tableStyles.mono}>{l.scope}</span>
                            )}
                          </td>
                          <td>
                            <Badge tone={s.tone}>{t(`traceAudit.links.${s.key}`)}</Badge>
                            <span className={tableStyles.sub}>{formatDate(l.expiresOn, locale)}</span>
                          </td>
                          <td>
                            {l.createdBy}
                            <span className={tableStyles.sub}>{formatDate(toCompanyDate(l.createdAt), locale)}</span>
                          </td>
                          <td className={tableStyles.actions}>
                            {s.key === 'active' && (
                              <Button size="sm" variant="ghost" onClick={() => setRevoking(l)}>
                                {t('traceAudit.links.revoke')}
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </DataTable>
              )}
            </>
          )}
        </>
      )}

      <p className={styles.rule}>{t('traceAudit.ruleNote')}</p>

      {sharing && data && (
        <ShareLinkDialog
          permits={data.nodes.filter((n) => n.kind === 'PERMIT').map((n) => n.id)}
          defaultScope={scopePermit || 'ALL'}
          by={user?.fullName ?? ''}
          onClose={() => setSharing(false)}
          onCreated={() => {
            reloadLinks();
            setTab('links');
          }}
        />
      )}
      <ConfirmDialog
        open={Boolean(revoking)}
        onClose={() => setRevoking(null)}
        title={t('traceAudit.links.revokeTitle')}
        description={t('traceAudit.links.revokeText', { recipient: revoking?.recipient ?? '' })}
        confirmLabel={t('traceAudit.links.revoke')}
        tone="danger"
        errorText={t('common.saveError')}
        onConfirm={async () => {
          if (!revoking) return;
          await revokeSharedLink(revoking.id, user?.fullName ?? '');
          setMessage(t('traceAudit.links.revokedMsg', { recipient: revoking.recipient }));
          reloadLinks();
        }}
      />
    </PageBody>
  );
}
