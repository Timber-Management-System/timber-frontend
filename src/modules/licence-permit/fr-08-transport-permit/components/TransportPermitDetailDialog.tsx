'use client';

import type { ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { formatDate } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { TransportPermit } from '../types/transport-permit.types';

import {
  isEditable,
  PERMIT_SCOPE_LABEL,
  PERMIT_STATUS_LABEL,
  PERMIT_STATUS_TONE,
} from './status';
import styles from './TransportPermitsPage.module.css';

export function TransportPermitDetailDialog({
  permit,
  onClose,
  onEdit,
  onApprove,
  onReject,
  onAdjust,
  onDispatchTrip,
  onPrintDeliveryNote,
}: {
  permit: TransportPermit;
  onClose: () => void;
  onEdit?: () => void;
  onApprove?: () => void;
  onReject?: () => void;
  onAdjust?: () => void;
  onDispatchTrip?: () => void;
  onPrintDeliveryNote?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const pending = permit.status === 'PENDING';
  const editable = isEditable(permit.status);
  const isBlocked = permit.status === 'EXPIRED' || permit.status === 'REJECTED';
  const isExpiringSoon =
    !isBlocked &&
    permit.expiresInHours !== undefined &&
    permit.expiresInHours > 0 &&
    permit.expiresInHours <= 48;

  const canDispatch =
    (permit.status === 'ACTIVE' || permit.status === 'IN_TRANSIT') &&
    (permit.scope === 'PER_TRIP'
      ? permit.status === 'ACTIVE'
      : (permit.completedTripsCount ?? 0) < (permit.scheduledTripsCount ?? 3));

  const rows: [string, ReactNode][] = [
    [
      'Reference',
      <span key="ref" className={styles.mono}>
        {permit.permitId}
      </span>,
    ],
    [
      'Delivery Note (BR-04)',
      <span key="dn" className={styles.mono}>
        {permit.deliveryNoteRef}
      </span>,
    ],
    [
      'Permit Scope (FR-08)',
      permit.scope === 'PER_CONSIGNMENT'
        ? `Per Consignment (${permit.completedTripsCount ?? 0} / ${permit.scheduledTripsCount ?? 3} Trips Dispatched)`
        : PERMIT_SCOPE_LABEL[permit.scope],
    ],
    [
      'Parent Felling Permit',
      <span key="fp" className={styles.mono}>
        {permit.parentFellingPermit}
      </span>,
    ],
    [
      'Trip / Consignment',
      <span key="trip" className={styles.mono}>
        {permit.tripOrConsignmentRef}
      </span>,
    ],
    ['Vehicle & Route', permit.vehicleAndRoute],
    [
      'Volume (Smalian Under-Bark, BR-15)',
      <span key="vol" className={styles.mono}>
        {permit.volumeM3.toFixed(1)} m³ ({permit.qrLogCount} QR Logs)
      </span>,
    ],
    [
      'Traceable QR Logs (BR-03)',
      <span key="logs" className={styles.mono}>
        {permit.traceableLogsSummary}
      </span>,
    ],
    [
      'Validity Period (FR-07)',
      <span key="exp" className={styles.mono}>
        {permit.issuedDate} → {permit.expiryDate}
      </span>,
    ],
    [
      'Status',
      <Badge key="status" tone={PERMIT_STATUS_TONE[permit.status]}>
        {PERMIT_STATUS_LABEL[permit.status]}
      </Badge>,
    ],
    ['Last updated', formatDate(permit.updatedAt, locale)],
  ];

  if (permit.driverName) {
    rows.push(['Assigned Driver', permit.driverName]);
  }
  if (permit.documentName) {
    rows.push([
      'Attached Document',
      <span key="doc" className={styles.mono}>
        {permit.documentName}
      </span>,
    ]);
  }
  if (permit.decisionReason) {
    rows.push(['Decision reason', permit.decisionReason]);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Record ${permit.permitId}`}
      closeLabel={t('common.close')}
      footerStart={
        onPrintDeliveryNote ? (
          <Button variant="ghost" onClick={onPrintDeliveryNote}>
            Print Delivery Note
          </Button>
        ) : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
          {editable && onEdit && (
            <Button variant="secondary" onClick={onEdit}>
              {t('common.edit')}
            </Button>
          )}
          {!editable && onAdjust && (
            <Button variant="secondary" onClick={onAdjust}>
              Log Adjustment
            </Button>
          )}
          {canDispatch && onDispatchTrip && (
            <Button variant="primary" onClick={onDispatchTrip}>
              {permit.scope === 'PER_CONSIGNMENT' ? 'Dispatch Next Batch Trip' : 'Dispatch Trip'}
            </Button>
          )}
          {pending && onReject && (
            <Button variant="danger" onClick={onReject}>
              {t('common.reject')}
            </Button>
          )}
          {pending && onApprove && (
            <Button variant="primary" onClick={onApprove}>
              {t('common.approve')}
            </Button>
          )}
        </>
      }
    >
      <div className={styles.viewAlerts}>
        {isBlocked && (
          <Callout tone="crit">
            <strong>BR-06 Auto-Lock Active:</strong> This transport permit is{' '}
            {PERMIT_STATUS_LABEL[permit.status].toLowerCase()}. Vehicle dispatch and timber movement
            are blocked.
          </Callout>
        )}
        {isExpiringSoon && (
          <Callout tone="warn">
            <strong>FR-07 Expiry Alert:</strong> Permit expires within {permit.expiresInHours} hours
            ({permit.expiryDate}). Complete transit reconciliation before expiry.
          </Callout>
        )}
      </div>

      <dl className={styles.details}>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {permit.auditTrail.length > 0 && (
        <div className={styles.auditBox}>
          <p className={styles.auditTitle}>
            <strong>BR-09 Immutable Audit Trail:</strong> Records tied to a permit cannot be
            deleted; corrections require a logged adjustment.
          </p>
          <ul className={styles.auditList}>
            {permit.auditTrail.map((entry) => (
              <li key={entry.id} className={styles.auditItem}>
                <span className={styles.mono}>{entry.timestamp}</span> —{' '}
                <strong>{entry.actor}</strong> {entry.action}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dialog>
  );
}
