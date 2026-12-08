'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { formatDate } from '@/shared/lib/format';

import type { ExpiryAlert } from '../types/expiry.types';
import {
  daysText,
  KIND_HREF,
  KIND_LABEL,
  NOTIFICATION_LABEL,
  SEVERITY_LABEL,
  SEVERITY_TONE,
  thresholdLabel,
} from '../utils/labels';

import styles from './ExpiryAlerts.module.css';

interface Props {
  alert: ExpiryAlert | null;
  /** Days left today (negative = expired). */
  days: number;
  locale: string;
  canAcknowledge: boolean;
  onClose: () => void;
  onAcknowledge: (id: string) => Promise<unknown>;
}

export function AlertDetailDialog({ alert, days, locale, canAcknowledge, onClose, onAcknowledge }: Props) {
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);

  const acknowledge = async () => {
    if (!alert || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await onAcknowledge(alert.id);
    } catch {
      setFailed(true); // the alert stays unacknowledged on screen: nothing was saved
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  const acknowledged = !!alert?.acknowledgedAt;

  return (
    <Dialog
      open={alert !== null}
      onClose={onClose}
      dismissible={!saving}
      size="md"
      eyebrow="Expiry alert"
      title={alert ? `${alert.documentRef} · ${thresholdLabel(alert.threshold)}` : 'Expiry alert'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Close
          </Button>
          {alert && (
            <Link href={KIND_HREF[alert.documentKind]} className={buttonClassName({ variant: 'secondary' })}>
              Open {KIND_LABEL[alert.documentKind].toLowerCase()}s
            </Link>
          )}
          {alert && canAcknowledge && !acknowledged && (
            <Button onClick={acknowledge} loading={saving}>
              Acknowledge alert
            </Button>
          )}
        </>
      }
    >
      {alert && (
        <>
          <Callout
            tone={alert.severity === 'notice' ? 'info' : alert.severity === 'urgent' ? 'warn' : 'crit'}
            title={daysText(days)}
          >
            {days < 0
              ? 'This document has expired. Transactions that depend on it are blocked until it is renewed.'
              : `Renew ${alert.documentRef} before ${formatDate(alert.expiresOn, locale)} to avoid blocked transactions.`}
          </Callout>
          {failed && (
            <div style={{ marginTop: 12 }}>
              <Callout tone="crit" title="Could not save the acknowledgement">
                Nothing was changed. Try again.
              </Callout>
            </div>
          )}
          <dl className={styles.details}>
            <div>
              <dt>Document</dt>
              <dd>
                {alert.documentRef} · {KIND_LABEL[alert.documentKind]}
              </dd>
            </div>
            <div>
              <dt>Holder</dt>
              <dd>{alert.holder}</dd>
            </div>
            <div>
              <dt>Expiry date</dt>
              <dd>{formatDate(alert.expiresOn, locale)}</dd>
            </div>
            <div>
              <dt>Days remaining</dt>
              <dd>{daysText(days)}</dd>
            </div>
            <div>
              <dt>Severity</dt>
              <dd>
                <Badge tone={SEVERITY_TONE[alert.severity]}>{SEVERITY_LABEL[alert.severity]}</Badge>
              </dd>
            </div>
            <div>
              <dt>Generated</dt>
              <dd>{formatDate(alert.generatedAt, locale)}</dd>
            </div>
            <div>
              <dt>Notification</dt>
              <dd>{NOTIFICATION_LABEL[alert.notificationStatus]}</dd>
            </div>
            <div>
              <dt>Acknowledgement</dt>
              <dd>
                {acknowledged
                  ? `By ${alert.acknowledgedBy} on ${formatDate(alert.acknowledgedAt!, locale)}`
                  : 'Not acknowledged'}
              </dd>
            </div>
          </dl>
        </>
      )}
    </Dialog>
  );
}
