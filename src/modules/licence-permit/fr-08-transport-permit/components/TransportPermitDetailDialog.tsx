'use client';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { Icon } from '@/shared/components/ui/Icon';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { TransportPermit } from '../types/transport-permit.types';

import { canDispatch, expiresSoon, isBlocked, isEditable, PERMIT_STATUS_TONE } from './status';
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
  const blocked = isBlocked(permit);
  const soon = expiresSoon(permit);
  const trips = permit.scheduledTripsCount ?? 1;
  const done = permit.completedTripsCount ?? 0;

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      eyebrow={t('transportPermit.detailEyebrow')}
      title={permit.permitId}
      closeLabel={t('common.close')}
      footerStart={
        onPrintDeliveryNote ? (
          <Button variant="ghost" leftIcon={<Icon name="file" />} onClick={onPrintDeliveryNote}>
            {t('transportPermit.deliveryNote')}
          </Button>
        ) : undefined
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
          {editable && onEdit && (
            <Button variant="secondary" leftIcon={<Icon name="edit" />} onClick={onEdit}>
              {t('common.edit')}
            </Button>
          )}
          {!editable && onAdjust && (
            <Button variant="secondary" onClick={onAdjust}>
              {t('transportPermit.adjust')}
            </Button>
          )}
          {canDispatch(permit) && onDispatchTrip && (
            <Button leftIcon={<Icon name="truck" />} onClick={onDispatchTrip}>
              {t(permit.scope === 'PER_CONSIGNMENT' ? 'transportPermit.dispatchNext' : 'transportPermit.dispatch')}
            </Button>
          )}
          {pending && onReject && (
            <Button variant="danger" onClick={onReject}>
              {t('common.reject')}
            </Button>
          )}
          {pending && onApprove && <Button onClick={onApprove}>{t('common.approve')}</Button>}
        </>
      }
    >
      <div className={styles.viewAlerts}>
        {blocked && (
          <Callout tone="crit" title={t('transportPermit.blockedTitle')}>
            {t('transportPermit.blockedText', { status: t(`transportPermit.status.${permit.status}`).toLowerCase() })}
          </Callout>
        )}
        {soon && (
          <Callout tone="warn" title={t('transportPermit.hoursLeft', { n: permit.expiresInHours ?? 0 })}>
            {t('transportPermit.expiringText', { date: formatDate(permit.expiryDate, locale) })}
          </Callout>
        )}
      </div>

      <DetailList
        columns={2}
        items={[
          {
            label: t('transportPermit.col.status'),
            value: (
              <Badge tone={PERMIT_STATUS_TONE[permit.status]}>{t(`transportPermit.status.${permit.status}`)}</Badge>
            ),
          },
          {
            label: t('transportPermit.col.deliveryNote'),
            value: <span className={styles.mono}>{permit.deliveryNoteRef}</span>,
          },
          {
            label: t('transportPermit.col.scope'),
            value:
              permit.scope === 'PER_CONSIGNMENT'
                ? `${t('transportPermit.scope.PER_CONSIGNMENT')} · ${t('transportPermit.tripsDone', { n: done, total: trips })}`
                : t('transportPermit.scope.PER_TRIP'),
          },
          {
            label: t('transportPermit.col.trip'),
            value: <span className={styles.mono}>{permit.tripOrConsignmentRef}</span>,
          },
          {
            label: t('transportPermit.col.parent'),
            value: <span className={styles.mono}>{permit.parentFellingPermit}</span>,
          },
          { label: t('transportPermit.col.vehicle'), value: permit.vehicleAndRoute },
          { label: t('transportPermit.col.driver'), value: permit.driverName, hidden: !permit.driverName },
          {
            label: t('transportPermit.col.volume'),
            value: `${permit.volumeM3.toFixed(1)} m³ · ${t('transportPermit.logsCount', { n: permit.qrLogCount })}`,
          },
          {
            label: t('transportPermit.col.logs'),
            value: <span className={styles.mono}>{permit.traceableLogsSummary}</span>,
          },
          {
            label: t('transportPermit.col.validity'),
            value: `${formatDate(permit.issuedDate, locale)} → ${formatDate(permit.expiryDate, locale)}`,
          },
          {
            label: t('transportPermit.col.document'),
            value: <span className={styles.mono}>{permit.documentName}</span>,
            hidden: !permit.documentName,
          },
          { label: t('transportPermit.col.decision'), value: permit.decisionReason, hidden: !permit.decisionReason },
          { label: t('transportPermit.col.updated'), value: formatDateTime(permit.updatedAt, locale) },
        ]}
      />

      {permit.auditTrail.length > 0 && (
        <section className={styles.auditBox} aria-labelledby="tp-history">
          <h3 id="tp-history" className={styles.auditTitle}>
            {t('transportPermit.history')}
          </h3>
          <p className={styles.sub}>{t('transportPermit.historyText')}</p>
          <ul className={styles.auditList}>
            {[...permit.auditTrail].reverse().map((entry) => (
              <li key={entry.id} className={styles.auditItem}>
                <span className={styles.auditWhen}>{formatDateTime(entry.timestamp, locale)}</span>
                <span>
                  <strong>{entry.actor}</strong> {entry.action}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Dialog>
  );
}
