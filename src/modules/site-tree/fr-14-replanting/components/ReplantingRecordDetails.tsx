
'use client';

import { Dialog } from '@/shared/components/ui/Dialog';
import { Button } from '@/shared/components/ui/Button';
import { FormSection } from '@/shared/components/ui/FormSection';
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { ReplantingRecord } from '../types/replanting.types';
import styles from './ReplantingRecordDetails.module.css';

interface ReplantingRecordDetailsProps {
  record: ReplantingRecord;
  onClose: () => void;
  onEdit: (record: ReplantingRecord) => void;
}

export function ReplantingRecordDetails({
  record,
  onClose,
  onEdit,
}: ReplantingRecordDetailsProps) {
  const t = useT();

  const statusClass =
    record.status === 'Completed'
      ? styles.completed
      : record.status === 'In Progress'
        ? styles.inProgress
        : styles.pending;

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={t('replanting.form.eyebrow')}
      title={t('replanting.details.title')}
      description={t('replanting.details.description')}
      size="lg"
      bodyTone="sections"
      closeLabel={t('common.close')}
      dismissible
      closeOnEscape={false}
      footer={
        <Button
          type="button"
          onClick={() => onEdit(record)}
        >
          {t('common.edit')}
        </Button>
      }
    >
      <FormSection
        number="01"
        title={t('replanting.details.sectionTitle')}
        columns={2}
      >
        <div className={styles.field}>
          <dt>{t('replanting.fields.recordId')}</dt>
          <dd>{record.id}</dd>
        </div>

        <div className={styles.field}>
          <dt>{t('replanting.fields.plantingDate')}</dt>
          <dd>{record.plantingDate}</dd>
        </div>

        <div className={styles.field}>
          <dt>{t('replanting.fields.site')}</dt>
          <dd>{record.site}</dd>
        </div>

        <div className={styles.field}>
          <dt>{t('replanting.fields.species')}</dt>
          <dd>{record.species}</dd>
        </div>

        <div className={styles.field}>
          <dt>{t('replanting.fields.treeCount')}</dt>
          <dd>{record.treeCount}</dd>
        </div>

        <div className={styles.field}>
          <dt>{t('replanting.fields.responsibleTeam')}</dt>
          <dd>{record.responsibleTeam || t('common.notSpecified')}</dd>
        </div>

        <div className={styles.field}>
          <dt>{t('replanting.fields.status')}</dt>
          <dd>
            <span className={`${styles.statusBadge} ${statusClass}`}>
              {record.status}
            </span>
          </dd>
        </div>
      </FormSection>
    </Dialog>
  );
}
