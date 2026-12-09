'use client';

/** FR-13 · One species: its listing, where the rule comes from, and every change (BR-09). */
import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import type { ProtectedSpecies } from '../types/species';

import styles from './Species.module.css';
import { STATUS_TONE } from './status';

export function SpeciesDetailsDialog({
  item,
  onClose,
  onEdit,
}: {
  item: ProtectedSpecies;
  onClose: () => void;
  /** Leave out to hide "Edit" (role without permission). */
  onEdit?: () => void;
}) {
  const t = useT();
  const locale = useLocale();

  return (
    <Dialog
      open
      onClose={onClose}
      size="md"
      bodyTone="sections"
      eyebrow={t('speciesPage.eyebrow')}
      title={item.name}
      description={item.scientificName || undefined}
      closeLabel={t('common.close')}
      footerStart={
        <Button variant="ghost" onClick={onClose}>
          {t('common.close')}
        </Button>
      }
      footer={onEdit && <Button onClick={onEdit}>{t('common.edit')}</Button>}
    >
      <FormSection number="01" title={t('speciesPage.section.protection')} columns={1}>
        <DetailList
          columns={2}
          items={[
            {
              label: t('speciesPage.col.status'),
              value: <Badge tone={STATUS_TONE[item.status]}>{t(`speciesPage.status.${item.status}`)}</Badge>,
            },
            { label: t('speciesPage.col.authority'), value: t(`speciesPage.authority.${item.authority}`) },
            { label: t('speciesPage.field.reference'), value: item.reference || '—' },
            { label: t('speciesPage.col.treesFlagged'), value: item.treesFlagged },
            { label: t('speciesPage.col.updatedAt'), value: formatDate(item.updatedAt, locale) },
            { label: t('speciesPage.col.updatedBy'), value: item.updatedBy },
          ]}
        />
        <FullWidth>
          <p className={styles.effect}>{t(`speciesPage.effect.${item.status}`)}</p>
        </FullWidth>
      </FormSection>
      <FormSection number="02" title={t('speciesPage.section.history')} columns={1}>
        <FullWidth>
          <ol className={styles.history}>
            {[...item.history].reverse().map((event, i) => (
              <li key={`${event.at}-${i}`}>
                <span className={styles.historyWhat}>
                  {t(`speciesPage.action.${event.action}`, { name: event.by })}
                  {event.from && event.to && (
                    <span className={styles.historyNote}>
                      {t(`speciesPage.status.${event.from}`)} → {t(`speciesPage.status.${event.to}`)}
                    </span>
                  )}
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
