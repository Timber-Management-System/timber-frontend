'use client';

import { useMemo, useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { useExpiryAlerts } from '../hooks/useExpiryAlerts';
import type { ExpiryAlert } from '../types/expiry.types';
import { daysRemaining, summarizeExpiry, thresholdFor } from '../utils/expiry';
import {
  daysText,
  KIND_LABEL,
  NOTIFICATION_LABEL,
  NOTIFICATION_TONE,
  SEVERITY_LABEL,
  SEVERITY_TONE,
  thresholdLabel,
} from '../utils/labels';

import { AlertDetailDialog } from './AlertDetailDialog';
import styles from './ExpiryAlerts.module.css';

type View = 'documents' | 'history';
type BandFilter = 'ALL' | '7' | '14' | '30' | 'EXPIRED';
const PAGE_SIZE = 8;

export function ExpiryAlertsPage() {
  const locale = useLocale();
  const session = useSession();
  const canAcknowledge = usePermission('licences-permits', 'U');
  const { documents, alerts, loading, error, refresh, acknowledge } = useExpiryAlerts(session?.user?.fullName ?? '');

  const [view, setView] = useState<View>('documents');
  const [band, setBand] = useState<BandFilter>('ALL');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  const today = companyToday();
  const summary = useMemo(() => summarizeExpiry(documents, today), [documents, today]);
  const openAlert = alerts.find((a) => a.id === openId) ?? null;

  // The newest alert per document cycle tells the table what to show in "Alert status".
  const latestByDoc = useMemo(() => {
    const map = new Map<string, ExpiryAlert>();
    for (const a of alerts) {
      const cur = map.get(a.documentId);
      if (!cur || a.generatedAt > cur.generatedAt) map.set(a.documentId, a);
    }
    return map;
  }, [alerts]);
  const unacknowledged = alerts.filter((a) => !a.acknowledgedAt);

  const rows = useMemo(
    () =>
      documents
        .filter((d) => d.status === 'ACTIVE')
        .map((d) => ({ doc: d, days: daysRemaining(d.expiresOn, today) }))
        .filter(({ days }) => {
          const t = thresholdFor(days);
          if (band === 'ALL') return t !== null;
          return String(t) === band;
        })
        .sort((a, b) => a.days - b.days),
    [documents, today, band],
  );

  const history = useMemo(() => [...alerts].sort((a, b) => b.generatedAt.localeCompare(a.generatedAt)), [alerts]);
  const list = view === 'documents' ? rows : history;
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const slice = <T,>(items: T[]) => items.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const bandCount = (b: BandFilter) =>
    documents.filter(
      (d) =>
        d.status === 'ACTIVE' &&
        (() => {
          const t = thresholdFor(daysRemaining(d.expiresOn, today));
          return b === 'ALL' ? t !== null : String(t) === b;
        })(),
    ).length;

  const BANDS: { id: BandFilter; label: string }[] = [
    { id: 'ALL', label: 'All' },
    { id: '7', label: '7 days (critical)' },
    { id: '14', label: '14 days (urgent)' },
    { id: '30', label: '30 days' },
    { id: 'EXPIRED', label: 'Expired' },
  ];

  const openDays = openAlert ? daysRemaining(openAlert.expiresOn, today) : 0;

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: 'Licences & permits' }, { label: 'Expiry alerts' }]}
        title="Licence & permit expiry alerts"
        description="The server checks every day and raises alerts 30, 14 and 7 days before expiry, and once when a document expires."
        actions={
          <Button variant="secondary" leftIcon={<Icon name="refresh" />} onClick={refresh}>
            Refresh
          </Button>
        }
      />

      <div className={styles.stack}>
        {error != null && (
          <Callout tone="crit" title="Could not load the latest alerts">
            What you see may be out of date.{' '}
            <Button variant="ghost" size="sm" onClick={refresh}>
              Try again
            </Button>
          </Callout>
        )}

        <section className={styles.kpiGrid} aria-label="Expiry summary">
          <div className={styles.kpi}>
            <h2 className={styles.kpiLabel}>Expiring licences</h2>
            <div className={styles.kpiValue}>{summary.expiringLicences}</div>
            <p className={styles.kpiNote}>Company licences within 30 days</p>
          </div>
          <div className={styles.kpi}>
            <h2 className={styles.kpiLabel}>Expiring permits</h2>
            <div className={styles.kpiValue}>{summary.expiringPermits}</div>
            <p className={styles.kpiNote}>Felling &amp; transport permits within 30 days</p>
          </div>
          <div className={`${styles.kpi} ${styles.kpiWarn}`}>
            <h2 className={styles.kpiLabel}>Needs urgent attention</h2>
            <div className={styles.kpiValue}>{summary.needsUrgentAttention}</div>
            <p className={styles.kpiNote}>
              {summary.critical} critical (7 days) · {summary.urgent} urgent (14 days)
            </p>
          </div>
          <div className={`${styles.kpi} ${summary.expired > 0 ? styles.kpiCrit : ''}`}>
            <h2 className={styles.kpiLabel}>Expired</h2>
            <div className={styles.kpiValue}>{summary.expired}</div>
            <p className={styles.kpiNote}>
              {summary.monitored} active documents monitored · {summary.upcoming} upcoming (30 days)
            </p>
          </div>
        </section>

        {unacknowledged.length > 0 && (
          <Card
            flush
            title={`Alerts to acknowledge (${unacknowledged.length})`}
            subtitle="Acknowledging is saved on the server for everyone."
          >
            <ul className={styles.alertList}>
              {unacknowledged.slice(0, 5).map((a) => (
                <li key={a.id} className={styles.alertItem}>
                  <div className={styles.alertMain}>
                    <span className={styles.alertTitle}>
                      <span className={styles.mono}>{a.documentRef}</span>
                      <Badge tone={SEVERITY_TONE[a.severity]}>{SEVERITY_LABEL[a.severity]}</Badge>
                    </span>
                    <span className={styles.alertMeta}>
                      {KIND_LABEL[a.documentKind]} · {a.holder} · {daysText(daysRemaining(a.expiresOn, today))}
                    </span>
                  </div>
                  <div className={styles.alertBtns}>
                    <Button size="sm" variant="secondary" onClick={() => setOpenId(a.id)}>
                      Review
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        )}

        <div className={styles.tabs} role="tablist" aria-label="Expiry views">
          {(
            [
              ['documents', 'Expiring documents'],
              ['history', `Alert history (${alerts.length})`],
            ] as [View, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={view === id}
              className={`${styles.tab} ${view === id ? styles.tabActive : ''}`}
              onClick={() => {
                setView(id);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <Card flush>
          {view === 'documents' && (
            <div className={styles.chips} role="group" aria-label="Filter by alert threshold">
              {BANDS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  aria-pressed={band === b.id}
                  className={`${styles.chip} ${band === b.id ? styles.chipActive : ''}`}
                  onClick={() => {
                    setBand(b.id);
                    setPage(1);
                  }}
                >
                  {b.label} ({bandCount(b.id)})
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className={styles.empty} role="status">
              Loading alerts…
            </div>
          ) : list.length === 0 ? (
            <div className={styles.empty}>
              <Icon name="shield" size={28} />
              <h3>
                {view === 'history' ? 'No alerts have been generated yet' : 'No licences or permits are expiring'}
              </h3>
              <p>
                {view === 'history'
                  ? 'Alerts appear here once a document comes within 30 days of expiry.'
                  : 'Every active licence and permit is valid for more than 30 days, or none match this filter.'}
              </p>
            </div>
          ) : view === 'documents' ? (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Reference</th>
                    <th scope="col">Type</th>
                    <th scope="col">Holder</th>
                    <th scope="col">Issued</th>
                    <th scope="col">Expires</th>
                    <th scope="col">Days remaining</th>
                    <th scope="col">Alert status</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {slice(rows).map(({ doc, days }) => {
                    const latest = latestByDoc.get(doc.id);
                    const sev = latest && latest.expiresOn === doc.expiresOn ? latest : undefined;
                    return (
                      <tr key={doc.id} className={days < 0 ? styles.rowCrit : undefined}>
                        <td data-label="Reference">
                          <span className={styles.mono}>{doc.reference}</span>
                        </td>
                        <td data-label="Type">{KIND_LABEL[doc.kind]}</td>
                        <td data-label="Holder">{doc.holder}</td>
                        <td data-label="Issued">{formatDate(doc.issuedOn, locale)}</td>
                        <td data-label="Expires">{formatDate(doc.expiresOn, locale)}</td>
                        <td data-label="Days remaining">
                          <Badge tone={days < 0 || days <= 7 ? 'crit' : days <= 14 ? 'warn' : 'neutral'}>
                            {daysText(days)}
                          </Badge>
                        </td>
                        <td data-label="Alert status">
                          {sev ? (
                            <Badge tone={sev.acknowledgedAt ? 'ok' : 'warn'}>
                              {sev.acknowledgedAt ? 'Acknowledged' : 'Needs acknowledgement'}
                            </Badge>
                          ) : (
                            <span className={styles.sub}>No alert yet</span>
                          )}
                        </td>
                        <td data-label="Action">
                          {sev ? (
                            <Button size="sm" variant="secondary" onClick={() => setOpenId(sev.id)}>
                              Review
                            </Button>
                          ) : (
                            <span className={styles.sub}>—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Document</th>
                    <th scope="col">Threshold</th>
                    <th scope="col">Generated</th>
                    <th scope="col">Notification</th>
                    <th scope="col">Acknowledgement</th>
                    <th scope="col">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {slice(history).map((a) => (
                    <tr key={a.id}>
                      <td data-label="Document">
                        <span className={styles.mono}>{a.documentRef}</span>
                        <span className={styles.sub}>{KIND_LABEL[a.documentKind]}</span>
                      </td>
                      <td data-label="Threshold">
                        <Badge tone={SEVERITY_TONE[a.severity]}>{thresholdLabel(a.threshold)}</Badge>
                      </td>
                      <td data-label="Generated">{formatDate(a.generatedAt, locale)}</td>
                      <td data-label="Notification">
                        <Badge tone={NOTIFICATION_TONE[a.notificationStatus]}>
                          {NOTIFICATION_LABEL[a.notificationStatus]}
                        </Badge>
                      </td>
                      <td data-label="Acknowledgement">
                        {a.acknowledgedAt ? (
                          <>
                            Acknowledged
                            <span className={styles.sub}>
                              {a.acknowledgedBy} · {formatDate(a.acknowledgedAt, locale)}
                            </span>
                          </>
                        ) : (
                          <span className={styles.sub}>Not acknowledged</span>
                        )}
                      </td>
                      <td data-label="Action">
                        <Button size="sm" variant="secondary" onClick={() => setOpenId(a.id)}>
                          Details
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && list.length > PAGE_SIZE && (
            <div className={styles.pager}>
              <span>
                Page {currentPage} of {pageCount}
              </span>
              <div className={styles.pagerBtns}>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={currentPage <= 1}
                  onClick={() => setPage(currentPage - 1)}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={currentPage >= pageCount}
                  onClick={() => setPage(currentPage + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      <AlertDetailDialog
        key={openId ?? 'none'}
        alert={openAlert}
        days={openDays}
        locale={locale}
        canAcknowledge={canAcknowledge}
        onClose={() => setOpenId(null)}
        onAcknowledge={acknowledge}
      />
    </div>
  );
}
