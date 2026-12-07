'use client';

/** FR-43 Export Sales - 4-stage consignment lifecycle progress strip. */
import { useT } from '@/web-requirements/wr-08-multi-language';

import type { ExportOrderStatus } from '../../types/export-sales.types';
import styles from '../ExportSalesPage.module.css';
import { orderStatusKey } from '../status';

const LIFECYCLE_STEPS = ['DRAFT', 'PENDING_DOCS', 'DOCS_READY', 'DISPATCHED'] as const;

function lifecycleIndex(status: ExportOrderStatus): number {
  if (status === 'DELIVERED') return 3;
  if (status === 'REVISION_REQUIRED') return 1;
  if (status === 'CANCELLED') return -1;
  return LIFECYCLE_STEPS.indexOf(status);
}

export function OrderLifecycleBar({ status }: { status: ExportOrderStatus }) {
  const t = useT();
  const currentStage = lifecycleIndex(status);

  if (currentStage < 0) return null;

  return (
    <ol className={styles.lifecycle} aria-label={t('exportSales.lifecycleAria')}>
      {LIFECYCLE_STEPS.map((stage, idx) => {
        const isRevisionStage = status === 'REVISION_REQUIRED' && idx === 1;
        const stateClass =
          idx < currentStage
            ? styles.stageDone
            : isRevisionStage
              ? styles.stageRevision
              : idx === currentStage
                ? styles.stageCurrent
                : styles.stageUpcoming;

        const label = isRevisionStage ? t(orderStatusKey('REVISION_REQUIRED')) : t(orderStatusKey(stage));

        return (
          <li key={stage} className={`${styles.stageItem} ${stateClass}`}>
            <span className={styles.stageDot} aria-hidden="true">
              {idx < currentStage ? '✓' : isRevisionStage ? '!' : idx + 1}
            </span>
            <span>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
