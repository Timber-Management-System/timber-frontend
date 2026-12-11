'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Icon } from '@/shared/components/ui/Icon';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ExpiryAlert } from '../types/expiry.types';
import { daysText, NOTIFICATION_TONE, SEVERITY_TONE } from '../utils/labels';

interface Props {
  alert: ExpiryAlert | null;
  /** Days left today (negative = expired). */
  days: number;
  /** The record in the module that owns the document. */
  href: string;
  canAcknowledge: boolean;
  onClose: () => void;
  onAcknowledge: (id: string) => Promise<unknown>;
}

export function AlertDetailDialog({ alert, days, href, canAcknowledge, onClose, onAcknowledge }: Props) {
  const t = useT();
  const locale = useLocale();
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
      eyebrow={t('expiry.dialog.eyebrow')}
      title={alert ? `${alert.documentRef} · ${t(`expiry.threshold.${alert.threshold}`)}` : t('expiry.dialog.eyebrow')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('ui.close')}
          </Button>
          {alert && (
            <Link href={href} className={buttonClassName({ variant: 'secondary' })}>
              {t('expiry.openRecord')}
              <Icon name="arrowUpRight" size={14} />
            </Link>
          )}
          {alert && canAcknowledge && !acknowledged && (
            <Button onClick={acknowledge} loading={saving} leftIcon={<Icon name="check" />}>
              {t('expiry.acknowledge')}
            </Button>
          )}
        </>
      }
    >
      {alert && (
        <>
          <Callout
            tone={alert.severity === 'notice' ? 'info' : alert.severity === 'urgent' ? 'warn' : 'crit'}
            title={daysText(days, t)}
          >
            {days < 0
              ? t('expiry.dialog.expiredText')
              : t('expiry.dialog.renewText', { ref: alert.documentRef, date: formatDate(alert.expiresOn, locale) })}
          </Callout>
          {failed && (
            <div style={{ marginTop: 12 }} role="alert">
              <Callout tone="crit" title={t('expiry.ackFailedTitle')}>
                {t('expiry.ackFailed')}
              </Callout>
            </div>
          )}
          <div style={{ marginTop: 16 }}>
            <DetailList
              columns={2}
              items={[
                {
                  label: t('expiry.col.document'),
                  value: `${alert.documentRef} · ${t(`expiry.kind.${alert.documentKind}`)}`,
                },
                { label: t('expiry.col.holder'), value: alert.holder },
                { label: t('expiry.col.expires'), value: formatDate(alert.expiresOn, locale) },
                { label: t('expiry.col.daysLeft'), value: daysText(days, t) },
                {
                  label: t('expiry.col.threshold'),
                  value: <Badge tone={SEVERITY_TONE[alert.severity]}>{t(`expiry.severity.${alert.severity}`)}</Badge>,
                },
                { label: t('expiry.col.generated'), value: formatDateTime(alert.generatedAt, locale) },
                {
                  label: t('expiry.col.notification'),
                  value: (
                    <Badge tone={NOTIFICATION_TONE[alert.notificationStatus]}>
                      {t(`expiry.notification.${alert.notificationStatus}`)}
                    </Badge>
                  ),
                },
                {
                  label: t('expiry.col.acknowledged'),
                  value: acknowledged
                    ? t('expiry.ack.by', {
                        name: alert.acknowledgedBy ?? '',
                        date: formatDateTime(alert.acknowledgedAt, locale),
                      })
                    : t('expiry.ack.needed'),
                },
              ]}
            />
          </div>
        </>
      )}
    </Dialog>
  );
}
