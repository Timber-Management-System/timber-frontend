'use client';

import { Card } from '@/shared/components/ui/Card';
import { useT } from '@/web-requirements/wr-08-multi-language';

import pageStyles from './AccountingExportPage.module.css';
import styles from './AccountingExportSkeleton.module.css';

export function AccountingExportSkeleton() {
  const t = useT();

  return (
    <div className={pageStyles.workspaceGrid} role="status" aria-label={t('accountingExport.loadingLabel')}>
      <div className={pageStyles.mainColumn}>
        <Card>
          <div className={styles.stack}>
            <div className={`${styles.bar} ${styles.title}`} />
            <div className={styles.gridTwo}>
              <div className={`${styles.bar} ${styles.field}`} />
              <div className={`${styles.bar} ${styles.field}`} />
            </div>
            <div className={`${styles.bar} ${styles.line}`} />
            <div className={styles.gridTwo}>
              <div className={`${styles.bar} ${styles.field}`} />
              <div className={`${styles.bar} ${styles.field}`} />
            </div>
          </div>
        </Card>

        <Card>
          <div className={styles.stack}>
            <div className={`${styles.bar} ${styles.title}`} />
            <div className={`${styles.bar} ${styles.row}`} />
            <div className={`${styles.bar} ${styles.row}`} />
            <div className={`${styles.bar} ${styles.row}`} />
          </div>
        </Card>
      </div>

      <div className={pageStyles.sideColumn}>
        <Card>
          <div className={styles.stack}>
            <div className={`${styles.bar} ${styles.title}`} />
            <div className={`${styles.bar} ${styles.row}`} />
            <div className={`${styles.bar} ${styles.row}`} />
            <div className={`${styles.bar} ${styles.row}`} />
          </div>
        </Card>
      </div>
    </div>
  );
}
