'use client';

import { useMemo, useState, type FormEvent } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { formatDate, formatTime } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { useFr22T } from '../i18n/messages';
import {
  computeTripMetrics,
  evaluateBr11Tolerance,
  validateReconciliationSubmit,
} from '../schemas/reconciliation.schema';
import type { DiscrepancyCategory, SubmitReconciliationInput, TransportTrip } from '../types/reconciliation.types';

import styles from './ReconciliationPage.module.css';
import { downloadCsv } from './status';

interface ReconciliationWorkspaceProps {
  trip: TransportTrip;
  allTrips: TransportTrip[];
  canEdit: boolean;
  userName: string;
  onSelectTrip: (tripId: string) => void;
  onBackToTrips: () => void;
  onToggleScan: (tripId: string, logId: string, received?: boolean) => Promise<void>;
  onSubmitReconciliation: (input: SubmitReconciliationInput) => Promise<void>;
  onRequestConfirmArrival: (trip: TransportTrip) => void;
}

const MANIFEST_PAGE_SIZE = 6;

export function ReconciliationWorkspace({
  trip,
  allTrips,
  canEdit,
  userName,
  onSelectTrip,
  onBackToTrips,
  onToggleScan,
  onSubmitReconciliation,
  onRequestConfirmArrival,
}: ReconciliationWorkspaceProps) {
  const t = useFr22T();
  const locale = useLocale();

  const [manifestQuery, setManifestQuery] = useState('');
  const [manifestPage, setManifestPage] = useState(1);
  const [qrInput, setQrInput] = useState('');
  const [qrFeedback, setQrFeedback] = useState<{ tone: 'ok' | 'warn' | 'crit'; text: string } | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [category, setCategory] = useState<DiscrepancyCategory>(
    trip.reconciliation?.investigationCategory ?? 'MISSING_IN_TRANSIT',
  );
  const [investigationNote, setInvestigationNote] = useState(trip.reconciliation?.investigationNote ?? '');
  const [submitErrors, setSubmitErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const metrics = useMemo(() => computeTripMetrics(trip.logs), [trip.logs]);
  const br11 = useMemo(() => evaluateBr11Tolerance(trip.logs), [trip.logs]);

  const filteredManifest = useMemo(() => {
    const q = manifestQuery.trim().toLowerCase();
    if (!q) return trip.logs;
    return trip.logs.filter((l) => l.logId.toLowerCase().includes(q) || l.species.toLowerCase().includes(q));
  }, [trip.logs, manifestQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredManifest.length / MANIFEST_PAGE_SIZE));
  const safePage = Math.min(manifestPage, totalPages);
  const pagedManifest = filteredManifest.slice((safePage - 1) * MANIFEST_PAGE_SIZE, safePage * MANIFEST_PAGE_SIZE);
  const fromIdx = filteredManifest.length === 0 ? 0 : (safePage - 1) * MANIFEST_PAGE_SIZE + 1;
  const toIdx = Math.min(safePage * MANIFEST_PAGE_SIZE, filteredManifest.length);

  // Pin missing/unscanned logs at top of QR Verification panel (matching wireframe FR-22 D2)
  const verificationLogs = useMemo(() => {
    const missing = trip.logs.filter((l) => !l.received);
    const matched = trip.logs.filter((l) => l.received);
    return [...missing, ...matched].slice(0, 12);
  }, [trip.logs]);

  const isArrivedOrLater = trip.status !== 'IN_TRANSIT';

  async function handleToggle(logId: string, nextReceived?: boolean) {
    if (!canEdit) return;
    setTogglingId(logId);
    setQrFeedback(null);
    try {
      await onToggleScan(trip.id, logId, nextReceived);
    } finally {
      setTogglingId(null);
    }
  }

  async function handleQrScan(e: FormEvent) {
    e.preventDefault();
    const cleaned = qrInput.trim().toUpperCase();
    if (!cleaned) return;
    const target = trip.logs.find((l) => l.logId.toUpperCase() === cleaned);
    if (!target) {
      setQrFeedback({
        tone: 'crit',
        text: t('fr22.recon.qrNotFound', { logId: cleaned, tripCode: trip.tripCode }),
      });
      return;
    }
    if (target.received) {
      setQrFeedback({
        tone: 'warn',
        text: t('fr22.recon.qrAlreadyScanned', { logId: target.logId }),
      });
      setQrInput('');
      return;
    }
    await handleToggle(target.logId, true);
    setQrFeedback({
      tone: 'ok',
      text: t('fr22.recon.qrScanSuccess', { logId: target.logId }),
    });
    setQrInput('');
  }

  async function handleSubmitReconcile(e: FormEvent) {
    e.preventDefault();
    const payload: SubmitReconciliationInput = {
      tripId: trip.id,
      submittedBy: userName,
      investigationCategory: br11.withinTolerance ? undefined : category,
      investigationNote,
    };
    const errors = validateReconciliationSubmit(payload, br11);
    if (Object.keys(errors).length > 0) {
      setSubmitErrors(errors);
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitReconciliation(payload);
      setSubmitErrors({});
    } finally {
      setSubmitting(false);
    }
  }

  function handleExportReport() {
    downloadCsv(
      `reconciliation-${trip.tripCode}.csv`,
      [
        t('fr22.recon.col.logId'),
        t('fr22.recon.col.species'),
        t('fr22.recon.col.volume'),
        t('fr22.recon.col.scanStatus'),
        t('fr22.recon.col.scanTime'),
      ],
      trip.logs.map((l) => [
        l.logId,
        l.species,
        `${l.volumeM3.toFixed(2)} m3`,
        l.received ? t('fr22.recon.tag.verified') : t('fr22.recon.tag.missing'),
        l.scannedAt ? `${formatDate(l.scannedAt, locale)} ${formatTime(l.scannedAt, locale)}` : '—',
      ]),
    );
  }

  return (
    <div className={styles.reconRoot}>
      <div className={styles.reconToolbar}>
        <div className={styles.reconToolbarLeft}>
          <Button variant="secondary" size="sm" leftIcon={<Icon name="arrowLeft" size={14} />} onClick={onBackToTrips}>
            {t('fr22.actions.backToTrips')}
          </Button>
          <div className={styles.tripSwitcher}>
            <SelectField
              label={t('fr22.recon.tripId')}
              value={trip.id}
              onChange={(e) => {
                onSelectTrip(e.target.value);
                setManifestPage(1);
                setManifestQuery('');
                setQrFeedback(null);
                setSubmitErrors({});
              }}
              options={allTrips.map((tr) => ({
                value: tr.id,
                label: `${tr.tripCode} · ${tr.vehicleNo} (${tr.routeLabel})`,
              }))}
            />
          </div>
        </div>

        <div className={styles.reconToolbarActions}>
          <Button variant="secondary" leftIcon={<Icon name="download" size={16} />} onClick={handleExportReport}>
            {t('fr22.actions.exportReport')}
          </Button>
          {!isArrivedOrLater && canEdit && (
            <Button leftIcon={<Icon name="factory" size={16} />} onClick={() => onRequestConfirmArrival(trip)}>
              {t('fr22.actions.confirmArrival')}
            </Button>
          )}
        </div>
      </div>

      {/* Trip metadata summary strip (FR-22 D2 header bar) */}
      <section className={styles.tripStrip} aria-label={t('fr22.recon.title', { tripCode: trip.tripCode })}>
        <div className={styles.stripCell}>
          <span className={styles.stripLabel}>{t('fr22.recon.tripId')}</span>
          <span className={styles.tripPill}>{trip.tripCode}</span>
        </div>
        <div className={styles.stripCell}>
          <span className={styles.stripLabel}>{t('fr22.recon.vehicle')}</span>
          <strong className={styles.mono}>{trip.vehicleNo}</strong>
        </div>
        <div className={styles.stripCell}>
          <span className={styles.stripLabel}>{t('fr22.recon.driver')}</span>
          <strong>{trip.driverName}</strong>
        </div>
        <div className={styles.stripCell}>
          <span className={styles.stripLabel}>{t('fr22.recon.permit')}</span>
          <strong className={styles.mono}>{trip.permitRef}</strong>
        </div>
        <div className={styles.stripCell}>
          <span className={styles.stripLabel}>{t('fr22.recon.routeOrigin')}</span>
          <strong>{trip.routeLabel}</strong>
        </div>
        <div className={styles.stripCell}>
          <span className={styles.stripLabel}>{t('fr22.recon.arrivalTime')}</span>
          <strong>
            {trip.arrivedAt
              ? `${formatDate(trip.arrivedAt, locale)}, ${formatTime(trip.arrivedAt, locale)}`
              : t('fr22.recon.pendingArrival')}
          </strong>
        </div>
        <div className={styles.stripCell}>
          <span className={styles.stripLabel}>{t('fr22.recon.receiver')}</span>
          <strong>{trip.sawmillReceiver ?? t('fr22.recon.pendingReceiver')}</strong>
        </div>
      </section>

      {/* 3 Comparison KPI Cards */}
      <section className={styles.compareGrid} aria-label={t('fr22.view.reconciliation')}>
        <div className={styles.compareCard}>
          <div className={styles.compareHead}>
            <span className={styles.kpiLabel}>{t('fr22.recon.card.loaded')}</span>
            <Icon name="truck" size={18} className={styles.compareIcon} />
          </div>
          <div className={styles.compareValueRow}>
            <span className={styles.kpiValue}>{metrics.loadedCount}</span>
            <span className={styles.compareUnit}>{t('fr22.recon.card.loadedUnit')}</span>
          </div>
          <p className={styles.kpiSub}>
            {t('fr22.recon.card.loadedSub', {
              vol: metrics.loadedVolumeM3.toFixed(1),
              origin: trip.originSite,
            })}
          </p>
        </div>

        <div className={styles.compareCard}>
          <div className={styles.compareHead}>
            <span className={styles.kpiLabel}>{t('fr22.recon.card.received')}</span>
            <Icon name="grid" size={18} className={styles.compareIcon} />
          </div>
          <div className={styles.compareValueRow}>
            <span className={styles.kpiValue}>{metrics.receivedCount}</span>
            <span className={styles.compareUnit}>{t('fr22.recon.card.receivedUnit')}</span>
          </div>
          <p className={styles.kpiSub}>
            {t('fr22.recon.card.receivedSub', { vol: metrics.receivedVolumeM3.toFixed(1) })}
          </p>
        </div>

        <div
          className={[styles.compareCard, br11.withinTolerance ? styles.compareCardOk : styles.compareCardAlert].join(
            ' ',
          )}
        >
          <div className={styles.compareHead}>
            <span className={styles.kpiLabel}>{t('fr22.recon.card.variance')}</span>
            <Badge tone={br11.withinTolerance ? 'ok' : 'crit'}>
              {br11.withinTolerance ? t('fr22.recon.card.withinTolerance') : t('fr22.recon.card.actionRequired')}
            </Badge>
          </div>
          <div className={styles.compareValueRow}>
            <span className={styles.kpiValue}>{metrics.missingCount > 0 ? `-${metrics.missingCount}` : '0'}</span>
            <span className={styles.compareUnit}>
              {metrics.missingCount > 0
                ? t('fr22.recon.card.missingText', {
                    vol: `-${metrics.varianceVolumeM3.toFixed(1)}`,
                  })
                : t('fr22.recon.card.matchedText')}
            </span>
          </div>
          <p className={styles.kpiSub}>
            {br11.withinTolerance
              ? t('fr22.recon.card.passesTolerance', { maxMissing: br11.maxMissingLogs })
              : t('fr22.recon.card.exceedsTolerance')}
          </p>
        </div>
      </section>

      {/* Side-by-Side Loaded Manifest vs QR Verification */}
      <div className={styles.splitGrid}>
        {/* Left: Loaded Logs Manifest */}
        <Card
          flush
          title={
            <span className={styles.panelTitleRow}>
              <span>{t('fr22.recon.manifestTitle')}</span>
              <span className={styles.countChip}>{metrics.loadedCount}</span>
            </span>
          }
          actions={
            <div className={styles.inlineSearch}>
              <TextField
                label={t('common.search')}
                icon="search"
                placeholder={t('fr22.recon.manifestSearch')}
                value={manifestQuery}
                onChange={(e) => {
                  setManifestQuery(e.target.value);
                  setManifestPage(1);
                }}
              />
            </div>
          }
        >
          <div className={styles.tableWrap}>
            <table className={styles.innerTable}>
              <thead>
                <tr>
                  <th scope="col">{t('fr22.recon.col.logId')}</th>
                  <th scope="col">{t('fr22.recon.col.species')}</th>
                  <th scope="col" className={styles.num}>
                    {t('fr22.recon.col.volume')}
                  </th>
                  <th scope="col">{t('fr22.recon.col.tagStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {pagedManifest.map((log) => (
                  <tr key={log.logId} className={!log.received ? styles.rowMissing : undefined}>
                    <th scope="row" className={styles.mono}>
                      {log.logId}
                    </th>
                    <td>{log.species}</td>
                    <td className={styles.num}>{log.volumeM3.toFixed(2)} m³</td>
                    <td>
                      <Badge tone={log.received ? 'ok' : 'crit'}>
                        {log.received ? t('fr22.recon.tag.verified') : t('fr22.recon.tag.missing')}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={styles.pager}>
            <span>
              {t('fr22.recon.showing', {
                from: fromIdx,
                to: toIdx,
                total: filteredManifest.length,
              })}
            </span>
            <div className={styles.pagerBtns}>
              <Button
                variant="ghost"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setManifestPage((p) => Math.max(1, p - 1))}
              >
                ‹ {t('common.prev')}
              </Button>
              <span className={styles.mono}>
                {safePage} / {totalPages}
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setManifestPage((p) => Math.min(totalPages, p + 1))}
              >
                {t('common.next')} ›
              </Button>
            </div>
          </div>
        </Card>

        {/* Right: Sawmill QR Scan Verification */}
        <Card
          flush
          title={
            <span className={styles.panelTitleRow}>
              <span>{t('fr22.recon.qrTitle')}</span>
              <span className={styles.countChip}>{t('fr22.recon.qrItems', { count: metrics.receivedCount })}</span>
            </span>
          }
          actions={
            <span className={styles.qrSummaryText}>
              {t('fr22.recon.qrSummary', {
                received: metrics.receivedCount,
                loaded: metrics.loadedCount,
              })}
            </span>
          }
        >
          <div className={styles.qrScanBar}>
            <form onSubmit={handleQrScan} className={styles.qrForm}>
              <div className={styles.qrFieldWrap}>
                <TextField
                  label={t('fr22.recon.qrTitle')}
                  icon="grid"
                  placeholder={t('fr22.recon.qrPlaceholder')}
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  disabled={!canEdit}
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                leftIcon={<Icon name="grid" size={16} />}
                disabled={!canEdit || !qrInput.trim()}
                className={styles.qrScanBtn}
              >
                {t('fr22.actions.scanQr')}
              </Button>
            </form>
            {qrFeedback && (
              <div className={styles.qrFeedback}>
                <Callout tone={qrFeedback.tone}>{qrFeedback.text}</Callout>
              </div>
            )}
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.innerTable}>
              <thead>
                <tr>
                  <th scope="col">{t('fr22.recon.col.logId')}</th>
                  <th scope="col">{t('fr22.recon.col.species')}</th>
                  <th scope="col">{t('fr22.recon.col.scanTime')}</th>
                  <th scope="col">{t('fr22.recon.col.scanStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {verificationLogs.map((log) => (
                  <tr key={log.logId} className={!log.received ? styles.rowMissing : undefined}>
                    <th scope="row" className={styles.mono}>
                      {log.logId}
                    </th>
                    <td>{log.species}</td>
                    <td className={styles.mono}>{log.scannedAt ? formatTime(log.scannedAt, locale) : '—'}</td>
                    <td>
                      <button
                        type="button"
                        disabled={!canEdit || togglingId === log.logId}
                        onClick={() => void handleToggle(log.logId)}
                        className={[
                          styles.scanToggle,
                          log.received ? styles.scanToggleOk : styles.scanToggleMissing,
                        ].join(' ')}
                        title={log.received ? t('fr22.actions.toggleMissing') : t('fr22.actions.toggleMatch')}
                      >
                        <Icon name={log.received ? 'check' : 'warning'} size={14} />
                        <span>
                          {log.received ? t('fr22.recon.status.matchedBtn') : t('fr22.recon.status.missingBtn')}
                        </span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* BR-11 Investigation Flag / Reconciliation Sign-Off Card */}
      <Card
        title={t('fr22.br11.title')}
        subtitle={
          trip.reconciliation
            ? t('fr22.br11.alreadySubmitted', {
                date: `${formatDate(trip.reconciliation.submittedAt, locale)} ${formatTime(trip.reconciliation.submittedAt, locale)}`,
                user: trip.reconciliation.submittedBy,
              })
            : undefined
        }
      >
        <form onSubmit={handleSubmitReconcile} noValidate className={styles.br11Form}>
          {!isArrivedOrLater && <Callout tone="warn">{t('fr22.br11.notArrivedNotice')}</Callout>}

          {br11.withinTolerance ? (
            <Callout tone="ok" title={t('fr22.br11.passTitle')}>
              {t('fr22.br11.passDetail', {
                loaded: metrics.loadedCount,
                vol: metrics.loadedVolumeM3.toFixed(2),
              })}
            </Callout>
          ) : (
            <Callout tone="crit" title={t('fr22.br11.failTitle')}>
              {t('fr22.br11.failDetail', {
                missing: br11.missingCount,
                ids: br11.missingLogIds.join(', '),
                vol: br11.varianceVolumeM3.toFixed(2),
                pct: br11.varianceVolumePct.toFixed(1),
              })}
            </Callout>
          )}

          {!br11.withinTolerance && (
            <div className={styles.formRow}>
              <SelectField
                label={t('fr22.br11.categoryLabel')}
                value={category}
                disabled={!canEdit}
                onChange={(e) => setCategory(e.target.value as DiscrepancyCategory)}
                options={[
                  { value: 'MISSING_IN_TRANSIT', label: t('fr22.br11.cat.MISSING_IN_TRANSIT') },
                  { value: 'QR_DAMAGED', label: t('fr22.br11.cat.QR_DAMAGED') },
                  { value: 'VOLUME_MISMATCH', label: t('fr22.br11.cat.VOLUME_MISMATCH') },
                  { value: 'OTHER', label: t('fr22.br11.cat.OTHER') },
                ]}
              />
              <TextField
                label={t('fr22.br11.noteLabel')}
                placeholder={t('fr22.br11.notePlaceholder')}
                value={investigationNote}
                disabled={!canEdit}
                onChange={(e) => {
                  setInvestigationNote(e.target.value);
                  if (submitErrors.investigationNote) setSubmitErrors({});
                }}
                error={submitErrors.investigationNote ? t(submitErrors.investigationNote) : undefined}
                required
              />
            </div>
          )}

          {br11.withinTolerance && (
            <TextField
              label={t('fr22.br11.noteOptionalLabel')}
              placeholder={t('fr22.br11.notePlaceholder')}
              value={investigationNote}
              disabled={!canEdit}
              onChange={(e) => setInvestigationNote(e.target.value)}
            />
          )}

          <div className={styles.br11Footer}>
            {canEdit && (
              <Button
                type="submit"
                variant={br11.withinTolerance ? 'primary' : 'danger'}
                loading={submitting}
                disabled={!isArrivedOrLater}
                leftIcon={<Icon name={br11.withinTolerance ? 'check' : 'warning'} size={16} />}
              >
                {br11.withinTolerance ? t('fr22.actions.markMatched') : t('fr22.actions.submitFlag')}
              </Button>
            )}
          </div>
        </form>
      </Card>
    </div>
  );
}
