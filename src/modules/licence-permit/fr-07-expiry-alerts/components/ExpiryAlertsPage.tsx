'use client';

import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';

import { PageBody } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DataTable, tableStyles } from '@/shared/components/ui/DataTable';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { FilterBar } from '@/shared/components/ui/FilterBar';
import { Icon } from '@/shared/components/ui/Icon';
import { Meter } from '@/shared/components/ui/Meter';
import { SelectField } from '@/shared/components/ui/SelectField';
import { StatTiles } from '@/shared/components/ui/StatTiles';
import { TabPanel, Tabs } from '@/shared/components/ui/Tabs';
import { useUrlParam } from '@/shared/hooks/useUrlParam';
import { usePermission, useSession } from '@/shared/lib/auth/SessionProvider';
import { downloadCsv } from '@/shared/lib/csv';
import { companyToday } from '@/shared/lib/dates';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { useExpiryAlerts } from '../hooks/useExpiryAlerts';
import type {
  AlertThreshold,
  ExpiringDocument,
  ExpiryAlert,
  ExpiryDocumentKind,
} from '../types/expiry.types';
import { daysRemaining, summarizeExpiry, thresholdFor } from '../utils/expiry';
import {
  daysText,
  KIND_ICON,
  NOTIFICATION_TONE,
  recordHref,
  SEVERITY_TONE,
} from '../utils/labels';

import { AlertDetailDialog } from './AlertDetailDialog';
import styles from './ExpiryAlerts.module.css';

type View = 'board' | 'history';
type Band = 'EXPIRED' | '7' | '14' | '30';

const BANDS: Band[] = ['EXPIRED', '7', '14', '30'];

const KINDS: ExpiryDocumentKind[] = [
  'COMPANY_LICENCE',
  'FELLING_PERMIT',
  'TRANSPORT_PERMIT',
];

const BAND_TONE: Record<Band, 'crit' | 'warn' | 'neutral'> = {
  EXPIRED: 'crit',
  '7': 'crit',
  '14': 'warn',
  '30': 'neutral',
};

const BAND_ICON = {
  EXPIRED: 'blocked',
  '7': 'warning',
  '14': 'clock',
  '30': 'calendar',
} as const;

const bandOf = (t: AlertThreshold | null): Band | null =>
  t === null ? null : (String(t) as Band);

interface Row {
  doc: ExpiringDocument;
  days: number;
  band: Band;
  alert?: ExpiryAlert;
}

export function ExpiryAlertsPage() {
  const t = useT();
  const locale = useLocale();
  const session = useSession();

  const canAcknowledge = usePermission('licences-permits', 'U');

  const {
    documents,
    alerts,
    loading,
    error,
    refresh,
    acknowledge,
  } = useExpiryAlerts(session?.user?.fullName ?? '');

  const [viewParam, setViewParam] = useUrlParam('view');
  const view: View = viewParam === 'history' ? 'history' : 'board';

  const [openId, setOpenId] = useUrlParam('alert');
  const [band, setBand] = useState<Band | ''>('');
  const [kind, setKind] = useState<ExpiryDocumentKind | ''>('');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);

  const inFlight = useRef(false);

  const today = companyToday();

  const summary = useMemo(
    () => summarizeExpiry(documents, today),
    [documents, today],
  );

  const docById = useMemo(
    () => new Map(documents.map((d) => [d.id, d])),
    [documents],
  );

  const kindLabel = (k: ExpiryDocumentKind) => t(`expiry.kind.${k}`);

  const allRows = useMemo<Row[]>(() => {
    const out: Row[] = [];

    for (const doc of documents) {
      if (doc.status !== 'ACTIVE') continue;

      const days = daysRemaining(doc.expiresOn, today);
      const b = bandOf(thresholdFor(days));

      if (!b) continue;

      const alert = alerts.find(
        (a) =>
          a.documentId === doc.id &&
          a.expiresOn === doc.expiresOn &&
          String(a.threshold) === b,
      );

      out.push({ doc, days, band: b, alert });
    }

    return out.sort((a, b) => a.days - b.days);
  }, [documents, alerts, today]);

  const needsAck = allRows.filter(
    (r) => r.alert && !r.alert.acknowledgedAt,
  ).length;

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();

    return allRows.filter(
      (r) =>
        (!band || r.band === band) &&
        (!kind || r.doc.kind === kind) &&
        (!onlyOpen || (r.alert && !r.alert.acknowledgedAt)) &&
        (!q ||
          [r.doc.reference, r.doc.holder].some((v) =>
            v.toLowerCase().includes(q),
          )),
    );
  }, [allRows, band, kind, onlyOpen, search]);

  const history = useMemo(() => {
    const q = search.trim().toLowerCase();

    return [...alerts]
      .filter(
        (a) =>
          (!kind || a.documentKind === kind) &&
          (!onlyOpen || !a.acknowledgedAt) &&
          (!q ||
            [a.documentRef, a.holder].some((v) =>
              v.toLowerCase().includes(q),
            )),
      )
      .sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
  }, [alerts, kind, onlyOpen, search]);

  const activeFilters = [
    band && view === 'board',
    kind,
    onlyOpen,
    search.trim(),
  ].filter(Boolean).length;

  const clearFilters = () => {
    setBand('');
    setKind('');
    setOnlyOpen(false);
    setSearch('');
  };

  const openAlert = alerts.find((a) => a.id === openId) ?? null;
  const openDoc = openAlert
    ? docById.get(openAlert.documentId)
    : undefined;

  async function quickAcknowledge(id: string) {
    if (inFlight.current) return;

    inFlight.current = true;
    setSavingId(id);
    setFailedId(null);

    try {
      await acknowledge(id);
    } catch {
      setFailedId(id);
    } finally {
      inFlight.current = false;
      setSavingId(null);
    }
  }

  function exportCsv() {
    if (view === 'board') {
      downloadCsv(
        'expiring-documents',
        [
          t('expiry.col.reference'),
          t('expiry.col.type'),
          t('expiry.col.holder'),
          t('expiry.col.issued'),
          t('expiry.col.expires'),
          t('expiry.col.daysLeft'),
          t('expiry.col.alert'),
        ],
        rows.map((r) => [
          r.doc.reference,
          kindLabel(r.doc.kind),
          r.doc.holder,
          formatDate(r.doc.issuedOn, locale),
          formatDate(r.doc.expiresOn, locale),
          r.days,
          r.alert
            ? t(
                r.alert.acknowledgedAt
                  ? 'expiry.ack.done'
                  : 'expiry.ack.needed',
              )
            : t('expiry.ack.none'),
        ]),
      );

      return;
    }

    downloadCsv(
      'expiry-alert-history',
      [
        t('expiry.col.document'),
        t('expiry.col.type'),
        t('expiry.col.threshold'),
        t('expiry.col.generated'),
        t('expiry.col.notification'),
        t('expiry.col.acknowledged'),
        t('expiry.col.by'),
      ],
      history.map((a) => [
        a.documentRef,
        kindLabel(a.documentKind),
        t(`expiry.threshold.${a.threshold}`),
        formatDate(a.generatedAt, locale),
        t(`expiry.notification.${a.notificationStatus}`),
        a.acknowledgedAt
          ? formatDate(a.acknowledgedAt, locale)
          : '',
        a.acknowledgedBy ?? '',
      ]),
    );
  }

  const exportDisabled =
    view === 'board' ? rows.length === 0 : history.length === 0;

  const exportButton = (
    <Button
      variant="primary"
      size="sm"
      rightIcon={<Icon name="download" />}
      onClick={exportCsv}
      disabled={exportDisabled}
    >
      {t('ui.exportCsv')}
    </Button>
  );

  const alertField = (
    <SelectField
      label={t('expiry.col.alert')}
      value={onlyOpen ? 'open' : ''}
      onChange={(e) => setOnlyOpen(e.target.value === 'open')}
      options={[
        {
          value: '',
          label: t('expiry.allAlerts'),
        },
        {
          value: 'open',
          label: t('expiry.ack.needed'),
        },
      ]}
    />
  );

  const bandCount = (b: Band) =>
    allRows.filter((r) => r.band === b).length;

  const toggleBand = (b: Band) => {
    setBand((cur) => (cur === b ? '' : b));

    if (view !== 'board') {
      setViewParam(null, { replace: true });
    }
  };

  return (
    <PageBody>
      <PageHeader
        title={t('expiry.title')}
        description={t('expiry.description')}
        actions={
          <div className={styles.refreshAction}>
            <Button
              variant="primary"
              rightIcon={<Icon name="refresh" />}
              onClick={refresh}
            >
              {t('expiry.refresh')}
            </Button>
          </div>
        }
      />

      <div className={styles.stack}>
        {error != null && (
          <Callout tone="crit" title={t('expiry.loadFailed')}>
            {t('expiry.loadFailedText')}{' '}
            <Button
              variant="ghost"
              size="sm"
              onClick={refresh}
            >
              {t('status.error.retry')}
            </Button>
          </Callout>
        )}

        <StatTiles
          label={t('ui.summary')}
          tiles={[
            ...BANDS.map((b) => ({
              id: `band-${b}`,
              icon: BAND_ICON[b],
              label: t(`expiry.band.${b}`),
              value: bandCount(b),
              hint: t(`expiry.bandHint.${b}`),
              tone:
                bandCount(b) === 0
                  ? ('ok' as const)
                  : BAND_TONE[b] === 'neutral'
                    ? ('neutral' as const)
                    : BAND_TONE[b],
              onClick: () => toggleBand(b),
              active: band === b,
            })),
            {
              id: 'ack',
              icon: 'bell',
              label: t('expiry.kpi.toAcknowledge'),
              value: needsAck,
              hint: t('expiry.kpi.monitored', {
                n: summary.monitored,
              }),
              tone: needsAck > 0 ? 'warn' : 'ok',
              onClick: () => setOnlyOpen((v) => !v),
              active: onlyOpen,
            },
          ]}
        />

        <Tabs<View>
          idPrefix="expiry"
          label={t('expiry.viewsLabel')}
          value={view}
          onChange={(v) =>
            setViewParam(v === 'board' ? null : v, {
              replace: true,
            })
          }
          tabs={[
            {
              id: 'board',
              label: t('expiry.tab.board'),
              count: allRows.length,
            },
            {
              id: 'history',
              label: t('expiry.tab.history'),
              count: alerts.length,
            },
          ]}
        />

        {/* Board (mobile): filter section on the left, Export CSV on the right, same row.
            History: normal wrapper, Alert + Export row is inside the FilterBar. */}
        <div
          className={
            view === 'board' ? styles.boardFilterRow : undefined
          }
        >
          <FilterBar
            search={{
              label: t('expiry.search'),
              value: search,
              onChange: setSearch,
              placeholder: t('expiry.searchHint'),
            }}
            activeCount={activeFilters}
            onClear={activeFilters ? clearFilters : undefined}
            actions={
              <div className={styles.desktopExport}>
                {exportButton}
              </div>
            }
            summary={t('ui.showing', {
              count: view === 'board' ? rows.length : history.length,
              total: view === 'board' ? allRows.length : alerts.length,
            })}
          >
            <SelectField
              label={t('expiry.col.type')}
              value={kind}
              onChange={(e) =>
                setKind(e.target.value as ExpiryDocumentKind | '')
              }
              options={[
                {
                  value: '',
                  label: t('expiry.allTypes'),
                },
                ...KINDS.map((k) => ({
                  value: k,
                  label: kindLabel(k),
                })),
              ]}
            />

            {view === 'board' && (
              <SelectField
                label={t('expiry.col.band')}
                value={band}
                onChange={(e) =>
                  setBand(e.target.value as Band | '')
                }
                options={[
                  {
                    value: '',
                    label: t('expiry.allBands'),
                  },
                  ...BANDS.map((b) => ({
                    value: b,
                    label: t(`expiry.band.${b}`),
                  })),
                ]}
              />
            )}

            {view === 'board' ? (
              alertField
            ) : (
              <div className={styles.alertFilterRow}>
                {alertField}

                <div className={styles.mobileExportInline}>
                  {exportButton}
                </div>
              </div>
            )}
          </FilterBar>

          {view === 'board' && (
            <div className={styles.mobileExportSide}>
              {exportButton}
            </div>
          )}
        </div>

        {loading ? (
          <p role="status">{t('common.loading')}</p>
        ) : view === 'board' ? (
          <TabPanel idPrefix="expiry" id="board">
            {rows.length === 0 ? (
              <EmptyState
                icon="shield"
                title={
                  allRows.length === 0
                    ? t('expiry.emptyTitle')
                    : t('ui.noMatch')
                }
                text={
                  allRows.length === 0
                    ? t('expiry.emptyText')
                    : t('ui.noMatchHint')
                }
              />
            ) : (
              BANDS.filter((b) =>
                rows.some((r) => r.band === b),
              ).map((b) => {
                const group = rows.filter((r) => r.band === b);

                return (
                  <section
                    key={b}
                    className={styles.group}
                    aria-labelledby={`band-${b}`}
                  >
                    <h2
                      id={`band-${b}`}
                      className={`${styles.groupTitle} ${styles[`tone_${BAND_TONE[b]}`]}`}
                    >
                      <Icon name={BAND_ICON[b]} size={18} />
                      {t(`expiry.band.${b}`)}
                      <span className={styles.groupCount}>
                        {group.length}
                      </span>
                    </h2>

                    <ul className={styles.cards}>
                      {group.map((r) => (
                        <DocumentCard
                          key={r.doc.id}
                          row={r}
                          canAcknowledge={canAcknowledge}
                          saving={savingId === r.alert?.id}
                          failed={failedId === r.alert?.id}
                          onAcknowledge={quickAcknowledge}
                          onDetails={(id) => setOpenId(id)}
                        />
                      ))}
                    </ul>
                  </section>
                );
              })
            )}
          </TabPanel>
        ) : (
          <TabPanel idPrefix="expiry" id="history">
            {history.length === 0 ? (
              <EmptyState
                icon="bell"
                title={
                  alerts.length === 0
                    ? t('expiry.noHistoryTitle')
                    : t('ui.noMatch')
                }
                text={
                  alerts.length === 0
                    ? t('expiry.noHistoryText')
                    : t('ui.noMatchHint')
                }
              />
            ) : (
              <DataTable
                caption={t('expiry.tab.history')}
                minWidth={820}
              >
                <thead>
                  <tr>
                    <th scope="col">
                      {t('expiry.col.document')}
                    </th>
                    <th scope="col">
                      {t('expiry.col.threshold')}
                    </th>
                    <th scope="col">
                      {t('expiry.col.generated')}
                    </th>
                    <th scope="col">
                      {t('expiry.col.notification')}
                    </th>
                    <th scope="col">
                      {t('expiry.col.acknowledged')}
                    </th>
                    <th
                      scope="col"
                      className={tableStyles.actions}
                    >
                      <span className="sr-only">
                        {t('common.actions')}
                      </span>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {history.map((a) => (
                    <tr
                      key={a.id}
                      className={
                        a.acknowledgedAt
                          ? tableStyles.rowOk
                          : tableStyles.rowWarn
                      }
                    >
                      <td>
                        <span className={styles.docCell}>
                          <Icon
                            name={KIND_ICON[a.documentKind]}
                            size={16}
                          />

                          <span>
                            <span className={styles.mono}>
                              {a.documentRef}
                            </span>
                            <span className={styles.sub}>
                              {kindLabel(a.documentKind)}
                            </span>
                          </span>
                        </span>
                      </td>

                      <td>
                        <Badge tone={SEVERITY_TONE[a.severity]}>
                          {t(`expiry.threshold.${a.threshold}`)}
                        </Badge>
                      </td>

                      <td>
                        {formatDate(a.generatedAt, locale)}
                      </td>

                      <td>
                        <Badge
                          tone={NOTIFICATION_TONE[a.notificationStatus]}
                        >
                          {t(
                            `expiry.notification.${a.notificationStatus}`,
                          )}
                        </Badge>
                      </td>

                      <td>
                        {a.acknowledgedAt ? (
                          <span>
                            {a.acknowledgedBy}
                            <span className={styles.sub}>
                              {formatDate(a.acknowledgedAt, locale)}
                            </span>
                          </span>
                        ) : (
                          <Badge tone="warn">
                            {t('expiry.ack.needed')}
                          </Badge>
                        )}
                      </td>

                      <td className={tableStyles.actions}>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setOpenId(a.id)}
                        >
                          {t('expiry.details')}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            )}
          </TabPanel>
        )}

        <p className={styles.ruleNote}>
          <Icon name="info" size={16} />
          {t('expiry.ruleNote')}
        </p>
      </div>

      <AlertDetailDialog
        key={openId ?? 'none'}
        alert={openAlert}
        days={
          openAlert
            ? daysRemaining(openAlert.expiresOn, today)
            : 0
        }
        href={
          openAlert
            ? recordHref(openDoc, openAlert.documentKind)
            : ''
        }
        canAcknowledge={canAcknowledge}
        onClose={() => setOpenId(null)}
        onAcknowledge={acknowledge}
      />
    </PageBody>
  );
}

function DocumentCard({
  row,
  canAcknowledge,
  saving,
  failed,
  onAcknowledge,
  onDetails,
}: {
  row: Row;
  canAcknowledge: boolean;
  saving: boolean;
  failed: boolean;
  onAcknowledge: (id: string) => void;
  onDetails: (id: string) => void;
}) {
  const t = useT();
  const locale = useLocale();

  const { doc, days, band, alert } = row;
  const tone = BAND_TONE[band];
  const acked = !!alert?.acknowledgedAt;

  return (
    <li
      className={`${styles.card} ${styles[`card_${tone}`]}`}
    >
      <div className={styles.cardHead}>
        <span
          className={`${styles.kindIcon} ${styles[`tone_${tone}`]}`}
          aria-hidden="true"
        >
          <Icon name={KIND_ICON[doc.kind]} size={20} />
        </span>

        <div className={styles.cardTitle}>
          <span className={styles.mono}>
            {doc.reference}
          </span>
          <span className={styles.sub}>
            {t(`expiry.kind.${doc.kind}`)}
          </span>
        </div>

        <Badge tone={tone === 'neutral' ? 'neutral' : tone}>
          {daysText(days, t)}
        </Badge>
      </div>

      <p className={styles.holder}>{doc.holder}</p>

      <Meter
        value={Math.max(0, days)}
        max={30}
        invert
        warnAt={47}
        critAt={24}
        label={t('expiry.meterLabel', {
          ref: doc.reference,
        })}
        valueText={t('expiry.expiresOn', {
          date: formatDate(doc.expiresOn, locale),
        })}
      />

      <div className={styles.cardFoot}>
        {alert ? (
          acked ? (
            <Badge tone="ok">
              {t('expiry.ack.byShort', {
                name: alert.acknowledgedBy ?? '',
              })}
            </Badge>
          ) : (
            <Badge tone="warn">
              {t('expiry.ack.needed')}
            </Badge>
          )
        ) : (
          <span className={styles.sub}>
            {t('expiry.ack.none')}
          </span>
        )}

        <div className={styles.cardActions}>
          {alert && canAcknowledge && !acked && (
            <Button
              size="sm"
              leftIcon={<Icon name="check" />}
              loading={saving}
              onClick={() => onAcknowledge(alert.id)}
            >
              {t('expiry.acknowledge')}
            </Button>
          )}

          {alert && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onDetails(alert.id)}
            >
              {t('expiry.details')}
            </Button>
          )}

          <Link
            href={recordHref(doc, doc.kind)}
            className={buttonClassName({
              variant: 'ghost',
              size: 'sm',
            })}
            aria-label={t('expiry.openRecordFor', {
              ref: doc.reference,
            })}
          >
            {t('expiry.openRecord')}
            <Icon name="arrowUpRight" size={14} />
          </Link>
        </div>
      </div>

      {failed && (
        <p className={styles.error} role="alert">
          {t('expiry.ackFailed')}
        </p>
      )}
    </li>
  );
}