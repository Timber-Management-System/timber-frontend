'use client';

/** FR-14 · One replanting job: where, what, who, survival, and every change (BR-09). */
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { survivalRate } from '../schemas/replanting.schema';
import type { ReplantingRecord } from '../types/replanting.types';

import styles from './Replanting.module.css';
import { STATUS_TONE } from './status';

export function ReplantingRecordDetails({
  record,
  felledOnLot,
  onClose,
  onEdit,
}: {
  record: ReplantingRecord;
  /** Trees felled on the same lot (FR-16). */
  felledOnLot: number;
  onClose: () => void;
  /** Leave out to hide "Edit" (no permission, or cancelled). */
  onEdit?: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const rate = survivalRate(record);

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('replanting.module')}
      title={record.recordId}
      description={record.siteLot}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
      footer={onEdit && <Button onClick={onEdit}>{t('common.edit')}</Button>}
    >
      <FormSection number="01" title={t('replanting.section.planting')} columns={1}>
        <DetailList
          columns={2}
          items={[
            {
              label: t('replanting.fields.status'),
              value: <Badge tone={STATUS_TONE[record.status]}>{t(`replanting.status.${record.status}`)}</Badge>,
            },
            { label: t('replanting.fields.plantingDate'), value: formatDate(record.plantingDate, locale) },
            { label: t('replanting.fields.site'), value: record.siteLot },
            { label: t('replanting.fields.species'), value: record.species },
            { label: t('replanting.fields.treeCount'), value: record.treeCount },
            { label: t('replanting.felledOnLot'), value: felledOnLot },
            { label: t('replanting.fields.responsibleTeam'), value: record.teamName },
            { label: t('replanting.fields.supervisor'), value: record.supervisor },
            { label: t('replanting.fields.notes'), value: record.notes || '-' },
            {
              label: t('replanting.col.addedBy'),
              value: `${record.createdBy} · ${formatDateTime(record.createdAt, locale)}`,
            },
          ]}
        />
      </FormSection>
      <FormSection number="02" title={t('replanting.section.survival')} columns={1}>
        <DetailList
          columns={2}
          items={[
            { label: t('replanting.fields.survivingCount'), value: record.survivingCount ?? '-' },
            { label: t('replanting.col.survival'), value: rate === null ? t('replanting.notChecked') : `${rate}%` },
            {
              label: t('replanting.fields.lastCheckDate'),
              value: record.lastCheckDate ? formatDate(record.lastCheckDate, locale) : '-',
            },
          ]}
        />
      </FormSection>
      <FormSection number="03" title={t('replanting.section.history')} columns={1}>
        <FullWidth>
          <ol className={styles.history}>
            {[...record.history].reverse().map((event, i) => (
              <li key={`${event.at}-${i}`}>
                <span className={styles.historyWhat}>
                  {t(`replanting.action.${event.action}`, { name: event.by })}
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
