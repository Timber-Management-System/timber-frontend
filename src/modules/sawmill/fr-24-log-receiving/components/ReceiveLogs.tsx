'use client';

import { use, useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection } from '@/shared/components/ui/FormSection';
import { Stepper } from '@/shared/components/ui/Stepper';
import { TextField } from '@/shared/components/ui/TextField';
import { SelectField } from '@/shared/components/ui/SelectField';
import { Callout } from '@/shared/components/ui/Callout';
import { Badge } from '@/shared/components/ui/Badge';
import { ApiError } from '@/shared/lib/api-client';
import { useT, useTranslateOr } from '@/web-requirements/wr-08-multi-language';

import type { ReceivingLog, ReceivingTrip } from '../types/live-receiving.types';
import {
  addReceivingLog, confirmReceivingReceipt, errorText, expectedCount, findReceivingLog,
  isMockReceiving, loadById, loadDetails, receiptLabel, rejectedCount,
  removeReceivingLog, saveReceiptDetails, totalVolume, verifiedCount,
} from '../api/receivingWorkflow';
import RemoveLogModal from './RemoveLogModal';
import ReceiptModal from './ReceiptModal';
import ScannedLogs from './ScannedLogs';
import ReceivingQrScanner from './ReceivingQrScanner';
import styles from './receiving.module.css';

export default function ReceiveTrip({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = use(params);
  const t = useT();
  const tOr = useTranslateOr();
  const [trip, setTrip] = useState<ReceivingTrip | null | undefined>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    loadById(tripId)
      .then((value) => { if (active) setTrip(value); })
      .catch((cause: unknown) => { if (active) setError(errorText(cause)); });
    return () => { active = false; };
  }, [tripId]);

  if (error) return <Callout tone="crit">{error}</Callout>;
  if (!trip) return <p>{trip === null ? t('common.loading') : tOr('logReceiving.tripNotFound', 'Trip not found.')}</p>;
  return <LegacyReceipt key={trip.id} trip={trip} />;
}

function LegacyReceipt({ trip }: { trip: ReceivingTrip }) {
  const tOr = useTranslateOr();
  const [open, setOpen] = useState(true);
  return (
    <>
      <Link href="/sawmill/log-receiving">{tOr('logReceiving.backDashboard', 'Back to Dashboard')}</Link>
      {open && (trip.status === 'Completed'
        ? <ReceiptModal trip={trip} onClose={() => setOpen(false)} />
        : <ReceivingFormDialog trip={trip} onClose={() => setOpen(false)} />)}
    </>
  );
}

interface ReceivingFormDialogProps {
  trip: ReceivingTrip;
  onClose: () => void;
}

export function ReceivingFormDialog({ trip: initialTrip, onClose }: ReceivingFormDialogProps) {
  const t = useT();
  const tOr = useTranslateOr();
  const tr = (key: string, fallback: string) => tOr(`logReceiving.${key}`, fallback);
  const [trip, setTrip] = useState(initialTrip);
  const [step, setStep] = useState(0);
  const [yard, setYard] = useState(() => String(initialTrip.live?.receipt?.yardLocationId ??
    (initialTrip.live?.yards.length === 1 ? initialTrip.live?.yards[0]?.id ?? '' : '')));
  const [input, setInput] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [candidate, setCandidate] = useState<ReceivingLog | null>(null);
  const [removeCandidate, setRemoveCandidate] = useState<ReceivingLog | null>(null);
  const [rejectCandidate, setRejectCandidate] = useState<ReceivingLog | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const lock = useRef(false);

  const readOnly = trip.status === 'Completed';
  const live = trip.live;
  const expected = expectedCount(trip);
  const verified = verifiedCount(trip);
  const rejected = rejectedCount(trip);
  const unresolved = Math.max(0, expected - verified - rejected);
  const receiptNo = receiptLabel(trip);
  const volume = totalVolume(trip);
  const yardOptions = live?.yards.map((item) => ({ value: String(item.id), label: `${item.code} — ${item.name}` })) ?? [];
  const existingYardId = live?.receipt?.yardLocationId;
  if (existingYardId != null && !yardOptions.some((item) => item.value === String(existingYardId))) {
    yardOptions.push({ value: String(existingYardId), label: `#${existingYardId}` });
  }

  const receiptDetails = [
    [tr('receiptNo', 'Receipt No.'), receiptNo],
    [t('logReceiving.cols.trip'), trip.id],
    [t('logReceiving.cols.origin'), trip.origin],
    [t('logReceiving.cols.vehicle'), trip.vehicle],
    [tr('driver', 'Driver'), trip.driver],
    [tr('deliveryDate', 'Delivery Date'), trip.date],
    [tr('expectedLogs', 'Expected Logs'), String(expected)],
  ];

  // One request at a time, including repeated clicks before React re-renders.
  async function run(action: () => Promise<void>, mutation = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (cause) {
      setError(errorText(cause));
      // On a network or refresh failure, the mutation may already have succeeded.
      // Read the server again before allowing another write. A rejected request (400/422) saved nothing.
      const rejected = cause instanceof ApiError && (cause.status === 400 || cause.status === 422);
      if (mutation && live && !rejected) setNeedsRefresh(true);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  async function reload() {
    await run(async () => {
      const latest = await loadDetails(trip);
      setTrip(latest);
      setYard(String(latest.live?.receipt?.yardLocationId ??
        (latest.live?.yards.length === 1 ? latest.live?.yards[0]?.id ?? '' : '')));
      setCandidate(null);
      setRemoveCandidate(null);
      setRejectCandidate(null);
      setNeedsRefresh(false);
      if (!latest.live?.receipt && latest.live) setStep(0);
    });
  }

  async function findLog(code = input) {
    if (busy || needsRefresh || readOnly || lock.current) return;
    setCandidate(null);
    await run(async () => setCandidate(await findReceivingLog(trip, code)));
  }

  function handleQrScan(code: string) {
    setScannerOpen(false);
    setInput(code);
    // Look up the scanned code immediately, not the previous input state.
    // The existing trip, stage and duplicate checks still apply.
    void findLog(code);
  }

  async function updateLog(reject = false) {
    if (!candidate || needsRefresh || readOnly) return;
    const selected = candidate;
    setRejectCandidate(null);
    await run(async () => {
      const updated = await addReceivingLog(trip, selected, reject);
      setTrip(updated);
      setCandidate(null);
      setInput('');
      setMessage(reject
        ? tr('rejectedSuccess', 'Log rejected successfully.')
        : tr('verifiedSuccess', 'Log added to receipt successfully.'));
    }, true);
  }

  async function removeLog() {
    if (!removeCandidate || needsRefresh || readOnly) return;
    const selected = removeCandidate;
    // Close the child dialog so any backend error is visible on the parent dialog.
    setRemoveCandidate(null);
    await run(async () => {
      setTrip(await removeReceivingLog(trip, selected));
      setCandidate(null);
      setInput('');
      setMessage(tr('removedSuccess', 'Log removed from the receipt.'));
    }, true);
  }

  async function advance(close = false) {
    if (needsRefresh || readOnly) return;
    if (step === 0 && live && !yard) {
      setError(tr('selectYard', 'Select an active yard location.'));
      return;
    }
    await run(async () => {
      if (step === 0) setTrip(await saveReceiptDetails(trip, Number(yard)));
      if (close) onClose();
      else setStep((current) => Math.min(2, current + 1));
    }, step === 0);
  }

  const canConfirm = unresolved === 0 && (!live ||
    (Boolean(live.receipt) && live.transportStatus === 'DELIVERED' && rejected === 0 &&
      expected > 0 && verified === expected));

  async function complete() {
    if (!canConfirm || needsRefresh || readOnly) return;
    await run(async () => {
      setTrip(await confirmReceivingReceipt(trip));
      onClose();
    }, true);
  }

  const blocked = busy || needsRefresh || readOnly;
  const measurement = candidate && (live ? candidate.girthCm : candidate.diameter);
  const editTitle = initialTrip.live ? Boolean(initialTrip.live.receipt) : initialTrip.status !== 'Pending';

  return (
    <>
      <Dialog
        open size="lg" bodyTone="sections"
        title={editTitle ? tr('editReceipt', 'Edit Receipt') : tr('newReceipt', 'New Receipt')}
        description={`${receiptNo} · ${trip.id}`}
        onClose={onClose} dismissible={!busy}
        subheader={<Stepper
          steps={[tr('receiptDetails', 'Receipt details'), tr('verifyLogs', 'Verify logs'), tr('review', 'Review')]}
          current={step} label={t('common.progress')} completedLabel={t('common.completed')}
          onStepClick={(index) => { if (!busy && !needsRefresh) setStep(index); }}
        />}
        footerStart={<Button variant="ghost" onClick={onClose} disabled={busy}>{t('common.close')}</Button>}
        footer={<>
          {step > 0 && <Button variant="secondary" disabled={busy || needsRefresh} onClick={() => setStep(step - 1)}>{t('common.back')}</Button>}
          {!readOnly && <Button variant="secondary" disabled={blocked} onClick={() => void advance(true)}>{tr('saveProgress', 'Save Progress')}</Button>}
          {step < 2
            ? <Button variant="primary" disabled={blocked} loading={busy} onClick={() => void advance()}>{t('common.continue')}</Button>
            : <Button variant="primary" disabled={blocked || !canConfirm} loading={busy} onClick={() => void complete()}>{tr('completeReceipt', 'Complete Receipt')}</Button>}
        </>}
      >
        <div className={`${styles.main} ${styles.dialogContent}`}>
          {error && <Callout tone="crit">{error}</Callout>}
          {message && <Callout tone="ok">{message}</Callout>}
          {needsRefresh && <Callout tone="warn">
            {tr('refreshRequired', 'The server may have saved the change. Refresh the receipt before trying again.')}
            <div className={styles.actions}><Button variant="secondary" loading={busy} onClick={() => void reload()}>{tr('refresh', 'Refresh')}</Button></div>
          </Callout>}
          {readOnly && <Callout tone="info">{tr('lockedReceipt', 'This receipt has been completed and is read-only.')}</Callout>}

          {step === 0 && <>
            <FormSection number="01" title={tr('receiptDetails', 'Receipt details')}>
              {receiptDetails.map(([label, value]) => <TextField key={label} label={label} value={value} readOnly />)}
              {live && <SelectField
                label={tr('yard', 'Yard location')}
                value={yard} options={yardOptions} placeholder={tr('selectYard', 'Select an active yard location')}
                disabled={blocked || verified > 0} required
                onChange={(event) => setYard(event.target.value)}
              />}
            </FormSection>
            {live && !live.yards.length && !live.receipt && <Callout tone="warn">{tr('noYards', 'No active yard locations are available.')}</Callout>}
          </>}

          {step === 1 && <>
            <FormSection number="02" title={tr('findLogSection', 'Scan or find a log')}>
              <div className={styles.fullWidth}>
                <div className={styles.lookupRow}>
                  <TextField label={tr('logId', 'Log ID')} placeholder={tr('logPlaceholder', 'e.g. LOG-001')}
                    value={input} disabled={blocked} onChange={(event) => {
                      setInput(event.target.value);
                      setCandidate(null);
                      setError('');
                      setMessage('');
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') { event.preventDefault(); void findLog(); }
                    }}
                  />
                  <Button variant="secondary" disabled={blocked || !input.trim()} loading={busy} onClick={() => void findLog()} leftIcon={<Icon name="search" size={17} />}>{tr('findLog', 'Find Log')}</Button>
                  <Button variant="secondary" disabled={blocked || scannerOpen} onClick={() => setScannerOpen(true)}>{tr('scanQr', 'Scan QR Code')}</Button>
                </div>
                <p className={styles.lookupHint}>{tr('qrLookupHint', 'Enter a Log ID manually or scan the QR tag.')}</p>
              </div>
            </FormSection>
            {candidate && <section className={styles.panel}>
              <div className={styles['panel-heading']}>
                <div>
                  <h2>{tr('logVerification', 'Log Verification')}</h2>
                  <p className={styles.muted}>{tr('reviewLog', 'Review the log before adding.')}</p>
                </div>
                <Badge tone="ok">{live ? tr('matchedTrip', 'Trip matched') : tr('verified', 'Verified')}</Badge>
              </div>
              <div className={styles.verification}>
                <dl className={styles.dialogDetails}>
                  {[
                    [tr('logId', 'Log ID'), candidate.id],
                    [tr('treeId', 'Tree ID'), candidate.treeId],
                    [tr('species', 'Species'), candidate.species],
                    [t('logReceiving.cols.trip'), candidate.tripId],
                    [live ? tr('girth', 'Girth (cm)') : tr('diameter', 'Diameter (cm)'), measurement ?? '—'],
                    [tr('length', 'Length (m)'), candidate.length ?? '—'],
                  ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                </dl>
                <div className={styles.volumeHighlight}>
                  <span>{live ? tr('registeredVolume', 'Registered volume') : tr('volume', 'Volume (m³)')}</span>
                  <strong>{candidate.volume == null ? '—' : `${candidate.volume.toFixed(3)} m³`}</strong>
                </div>
                <Callout tone="ok">{live ? tr('matchedHint', 'Matched to this trip. Final verification happens when the log is added.') : tr('matchedDemo', 'Matched to this trip. Not previously received.')}</Callout>
                <div className={styles.actions}>
                  <Button variant="danger" disabled={blocked || !isMockReceiving} onClick={() => setRejectCandidate(candidate)}>{t('common.reject')}</Button>
                  <Button variant="primary" disabled={blocked} loading={busy} onClick={() => void updateLog()}>{tr('addReceipt', 'Add to Receipt')}</Button>
                </div>
                {live && <p className={styles.muted}>{tr('rejectUnavailable', 'Physical rejection is not available in this backend phase.')}</p>}
              </div>
            </section>}

            <ScannedLogs trip={trip} onRemove={readOnly ? undefined : setRemoveCandidate} busy={blocked} />
            <div className={styles.receiptTotals}>
              <div className={styles.totalItem}><small>{tr('totalLogs', 'Total Logs')}</small><strong>{verified}/{expected}</strong></div>
              <div className={styles.totalItem}><small>{tr('totalVolume', 'Total Volume')}</small><strong>{volume.toFixed(3)} m³</strong></div>
            </div>
          </>}

          {step === 2 && <>
            <FormSection number="03" title={tr('reviewReceipt', 'Review receipt')}>
              {[
                [tr('receiptNo', 'Receipt No.'), receiptNo],
                [t('logReceiving.cols.trip'), trip.id],
                [tr('expectedLogs', 'Expected Logs'), String(expected)],
                [tr('verifiedLogs', 'Verified Logs'), String(verified)],
                [tr('rejectedLogs', 'Rejected Logs'), String(rejected)],
                [tr('unverifiedLogs', 'Unverified Logs'), String(unresolved)],
                [tr('totalVolume', 'Total Volume'), `${volume.toFixed(3)} m³`],
              ].map(([label, value]) => <TextField key={label} label={label} value={value} readOnly />)}
            </FormSection>
            <ScannedLogs trip={trip} />
            {unresolved > 0 && <Callout tone="warn">{tr('unresolvedHint', 'Some expected logs are still unverified. Return to the verification step.')}</Callout>}
            {live ? <Callout tone={live.transportStatus === 'DELIVERED' ? 'info' : 'warn'}>
              {live.transportStatus !== 'DELIVERED'
                ? tr('confirmDiscrepancy', 'Resolve the delivery discrepancy before confirming.')
                : tr('confirmPhysicalOnly', 'Confirmation locks this physical receipt. Afterwards, open the completed receipt and add its logs to yard stock.')}
            </Callout>
              : unresolved === 0 && <Callout tone="ok">{tr('readyDemo', 'All expected logs have been reconciled. This demo receipt is ready to complete.')}</Callout>}
          </>}
        </div>
      </Dialog>

      {scannerOpen && step === 1 && !readOnly && (
        <ReceivingQrScanner onScan={handleQrScan} onClose={() => setScannerOpen(false)} />
      )}
      {removeCandidate && <RemoveLogModal log={removeCandidate} onClose={() => setRemoveCandidate(null)} onConfirm={() => void removeLog()} busy={busy} />}
      {rejectCandidate && isMockReceiving && <Dialog open size="sm" title={tr('rejectTitle', 'Reject log?')}
        onClose={() => setRejectCandidate(null)} dismissible={!busy}
        footer={<>
          <Button variant="secondary" disabled={busy} onClick={() => setRejectCandidate(null)}>{t('common.cancel')}</Button>
          <Button variant="danger" loading={busy} onClick={() => void updateLog(true)}>{t('common.reject')}</Button>
        </>}
      >
        <dl className={styles.dialogDetails}>
          <div><dt>{tr('logId', 'Log ID')}</dt><dd>{rejectCandidate.id}</dd></div>
          <div><dt>{tr('species', 'Species')}</dt><dd>{rejectCandidate.species}</dd></div>
          <div><dt>{tr('volume', 'Volume (m³)')}</dt><dd>{rejectCandidate.volume?.toFixed(3) ?? '—'}</dd></div>
        </dl>
        <Callout tone="warn">{tr('rejectHint', 'This log will be recorded as rejected and will not be included in the received timber volume.')}</Callout>
      </Dialog>}
    </>
  );
}
