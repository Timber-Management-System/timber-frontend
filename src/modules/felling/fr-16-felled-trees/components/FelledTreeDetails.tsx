'use client';

import { Badge } from '@/shared/components/ui/Badge';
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
  const isCompleted = record.status === 'COMPLETED';

  // Record information
  const details = [
    { label: 'Record ID', value: record.recordId },
    { label: 'Felling Date', value: record.fellingDate },
    { label: 'Felling Team', value: record.fellingTeam },
    { label: 'Site / Location', value: record.siteLocation },
    { label: 'Tree ID', value: record.treeId },
    { label: 'Permit ID', value: record.permitId },
    {
      label: 'Actual Length',
      value: `${record.actualLength} m`,
    },
    {
      label: 'Actual Diameter',
      value: `${record.actualDiameter} cm`,
    },
  ];

  return (
    <Dialog
      open
      onClose={onBack}
      eyebrow="Felling Operations"
      title={`Felled Tree Details - ${record.recordId}`}
      size="lg"
      closeLabel="Close"
      footer={
        <>
          <Button variant="secondary" onClick={onBack}>
            Close
          </Button>

          <Button
            variant="secondary"
            onClick={onManageLogs}
            disabled={!onManageLogs}
          >
            Manage Logs
          </Button>

          {onEdit && (
            <Button onClick={onEdit}>
              Edit Record
            </Button>
          )}
        </>
      }
    >
      <div className={styles.cardHeader}>
        <h3 className={styles.sectionTitle}>
          Record Information
        </h3>

        <Badge tone={isCompleted ? 'ok' : 'warn'}>
          {isCompleted ? 'Completed' : 'Pending'}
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
          <dt className={styles.label}>Remarks</dt>
          <dd className={styles.value}>
            {record.remarks?.trim() || 'No remarks provided.'}
          </dd>
        </div>
      </dl>
    </Dialog>
  );
}