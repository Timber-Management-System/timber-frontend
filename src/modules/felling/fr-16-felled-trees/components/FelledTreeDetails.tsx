'use client';

import { Badge } from '@/shared/components/ui/Badge';
import { useT } from '@/web-requirements/wr-08-multi-language';
import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import type { FelledTree } from '../types/felled-trees.types';
import styles from './FelledTreeDetails.module.css';

interface FelledTreeDetailsProps {
  record: FelledTree;
  onBack: () => void;
  onEdit?: () => void;
  onManageLogs?: () => void;
}

export function FelledTreeDetails({
  record,
  onBack,
    onEdit,
  onManageLogs,
}: FelledTreeDetailsProps) {
  const t = useT();
  const isCompleted = record.status === 'COMPLETED';

  // Record information
  const details = [
    { label: t('felledTrees.recordId'), value: record.recordId },
    { label: t('felledTrees.fellingDate'), value: record.fellingDate },
    { label: t('felledTrees.fellingTeam'), value: record.fellingTeam },
    { label: t('felledTrees.siteLocation'), value: record.siteLocation },
    { label: t('felledTrees.treeId'), value: record.treeId },
    { label: t('felledTrees.permitId'), value: record.permitId },
    {
      label: t('felledTrees.actualLength'),
      value: `${record.actualLength} m`,
    },
    {
      label: t('felledTrees.actualDiameter'),
      value: `${record.actualDiameter} cm`,
    },
  ];

  return (
    <Dialog
      open
      onClose={onBack}
      eyebrow={t("felledTrees.eyebrow")}
      title={`${t("felledTrees.detailsTitle")} - ${record.recordId}`}
      size="lg"
      closeLabel={t("felledTrees.close")}
      footer={
        <>
          <Button variant="secondary" onClick={onBack}>
            {t('felledTrees.close')}
          </Button>

          <Button
            variant="secondary"
            onClick={onManageLogs}
            disabled={!onManageLogs}
          >
            {t('felledTrees.manageLogs')}
          </Button>

          {onEdit && (
            <Button onClick={onEdit}>
              {t('felledTrees.editRecord')}
            </Button>
          )}
        </>
      }
    >
      <div className={styles.cardHeader}>
        <h3 className={styles.sectionTitle}>
          {t('felledTrees.recordInformation')}
        </h3>

        <Badge tone={isCompleted ? 'ok' : 'warn'}>
          {isCompleted ? t('felledTrees.completed') : t('felledTrees.pending')}
        </Badge>
      </div>

      <dl className={styles.grid}>
        {details.map((detail) => (
          <div key={detail.label} className={styles.field}>
            <dt className={styles.label}>{detail.label}</dt>
            <dd className={styles.value}>{detail.value}</dd>
          </div>
        ))}

        <div className={`${styles.field} ${styles.fullWidth}`}>
          <dt className={styles.label}>{t("felledTrees.remarks")}</dt>
          <dd className={styles.value}>
            {record.remarks?.trim() || t('felledTrees.noRemarks')}
          </dd>
        </div>
      </dl>
    </Dialog>
  );
}