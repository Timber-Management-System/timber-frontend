'use client';

/** FR-16 · Felled tree details: the tree, where and who, the measurements, quota entries and history. */
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { FelledTree } from '../types/felled-trees.types';

import styles from './FelledTrees.module.css';
import { m3, STATUS_TONE } from './status';

export function FelledTreeDetailsDialog({
  record,
  onClose,
  onCorrect,
  onLogs,
}: {
  record: FelledTree;
  onClose: () => void;
  /** Leave out to hide "Correct" (role without permission, or a voided record). */
  onCorrect?: () => void;
  /** Opens FR-17 for this tree's logs. */
  onLogs?: () => void;
}) {
  const t = useT();
  const locale = useLocale();

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('felledTrees.module')}
      title={record.recordId}
      description={t('felledTrees.view.description', { tree: record.treeId, site: record.siteLot })}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
      footer={
        <>
          {onLogs && record.status !== 'VOIDED' && (
            <Button variant="secondary" leftIcon={<Icon name="box" />} onClick={onLogs}>
              {t('felledTrees.manageLogs')}
            </Button>
          )}
          {onCorrect && <Button onClick={onCorrect}>{t('felledTrees.correct')}</Button>}
        </>
      }
    >
      <FormSection number="01" title={t('felledTrees.section.tree')} columns={1}>
        <DetailList
          columns={2}
          items={[
            {
              label: t('felledTrees.col.status'),
              value: <Badge tone={STATUS_TONE[record.status]}>{t(`felledTrees.status.${record.status}`)}</Badge>,
            },
            { label: t('felledTrees.field.fellingDate'), value: formatDate(record.fellingDate, locale) },
            { label: t('felledTrees.field.tree'), value: <span className={styles.mono}>{record.treeId}</span> },
            { label: t('felledTrees.col.species'), value: record.species },
            { label: t('felledTrees.field.siteLot'), value: record.siteLot },
            { label: t('felledTrees.col.permit'), value: <span className={styles.mono}>{record.permitId}</span> },
            {
              label: t('felledTrees.field.workOrder'),
              value: record.workOrderRef ? <span className={styles.mono}>{record.workOrderRef}</span> : '—',
            },
            { label: t('felledTrees.field.team'), value: record.fellingTeam },
            { label: t('felledTrees.field.coordinator'), value: record.coordinator },
            {
              label: t('felledTrees.col.recordedBy'),
              value: `${record.recordedBy} · ${formatDateTime(record.recordedAt, locale)}`,
            },
          ]}
        />
      </FormSection>
      <FormSection number="02" title={t('felledTrees.section.measure')} columns={1}>
        <DetailList
          columns={2}
          items={[
            { label: t('felledTrees.field.length'), value: record.actualLength },
            { label: t('felledTrees.field.diameter'), value: record.actualDiameter },
            { label: t('felledTrees.col.volume'), value: m3(record.volumeM3) },
            { label: t('felledTrees.field.logs'), value: record.logCount },
            {
              label: t('felledTrees.col.quotaEntries'),
              value: record.quotaEntryRefs.length ? (
                <span className={styles.mono}>{record.quotaEntryRefs.join(', ')}</span>
              ) : (
                t('felledTrees.view.quotaEarlier')
              ),
            },
            { label: t('felledTrees.field.remarks'), value: record.remarks || '—' },
          ]}
        />
      </FormSection>
      <FormSection number="03" title={t('felledTrees.section.history')} columns={1}>
        <FullWidth>
          <ol className={styles.history}>
            {[...record.history].reverse().map((event, i) => (
              <li key={`${event.at}-${i}`}>
                <span className={styles.historyWhat}>
                  {t(`felledTrees.action.${event.action}`, { name: event.by })}
                  {event.note && <span className={styles.historyNote}>{event.note}</span>}
                  {event.changes?.map((c) => (
                    <span key={c.key} className={styles.historyNote}>
                      {t(c.key)}: {c.from} → {c.to}
                    </span>
                  ))}
                  {event.quota && <span className={styles.historyNote}>{t(event.quota.key, event.quota.values)}</span>}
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
