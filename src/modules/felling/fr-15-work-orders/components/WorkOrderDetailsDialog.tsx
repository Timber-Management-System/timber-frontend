'use client';

/** FR-15 · Work order details: where, when, the team and coordinator, equipment and its history. */
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { DirectionsLink } from '@/web-requirements/wr-06-map-view';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { FellingWorkOrder } from '../types/work-orders.types';

import { STATUS_TONE } from './status';
import styles from './WorkOrders.module.css';

export function WorkOrderDetailsDialog({
  order,
  onClose,
  onEdit,
}: {
  order: FellingWorkOrder;
  onClose: () => void;
  /** Leave out to hide "Edit" (role without permission, or the order is closed). */
  onEdit?: () => void;
}) {
  const t = useT();
  const locale = useLocale();

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('workOrders.module')}
      title={order.workOrderId}
      description={order.siteLot}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
      footer={
        <>
          <DirectionsLink latitude={order.latitude} longitude={order.longitude} name={order.siteLot} />
          {onEdit && <Button onClick={onEdit}>{t('common.edit')}</Button>}
        </>
      }
    >
      <FormSection number="01" title={t('workOrders.section.details')} columns={1}>
        <DetailList
          columns={2}
          items={[
            {
              label: t('workOrders.col.status'),
              value: <Badge tone={STATUS_TONE[order.status]}>{t(`workOrders.status.${order.status}`)}</Badge>,
            },
            { label: t('workOrders.field.scheduledDate'), value: formatDate(order.scheduledDate, locale) },
            { label: t('workOrders.field.siteLot'), value: order.siteLot },
            { label: t('workOrders.col.permit'), value: <span className={styles.mono}>{order.permitId || '-'}</span> },
            { label: t('workOrders.field.team'), value: order.teamName },
            { label: t('workOrders.col.leader'), value: order.teamLeader },
            { label: t('workOrders.field.coordinator'), value: order.coordinator },
            {
              label: t('workOrders.col.addedBy'),
              value: `${order.createdBy} · ${formatDateTime(order.createdAt, locale)}`,
            },
            { label: t('workOrders.field.targetTrees'), value: order.targetTrees },
            {
              label: t('workOrders.field.equipment'),
              value: order.equipment.map((e) => t(`workOrders.equipment.${e}`)).join(', '),
            },
            { label: t('workOrders.field.notes'), value: order.notes || '-' },
          ]}
        />
      </FormSection>
      <FormSection number="02" title={t('workOrders.section.history')} columns={1}>
        <FullWidth>
          <ol className={styles.history}>
            {[...order.history].reverse().map((event, i) => (
              <li key={`${event.at}-${i}`}>
                <span className={styles.historyWhat}>
                  {t(`workOrders.action.${event.action}`, { name: event.by })}
                  {event.note && <span className={styles.historyNote}>{event.note}</span>}
                </span>
                <time dateTime={event.at} className={styles.historyWhen}>
                  {formatDateTime(event.at, locale)}
                </time>
              </li>
            ))}
          </ol>
        </FullWidth>
      </FormSection>
    </Dialog>
  );
}
