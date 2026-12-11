
'use client';

import { useT } from '@/web-requirements/wr-08-multi-language';
import { Button } from '@/shared/components/ui/Button';

import styles from './ReplantingRecordsTable.module.css';
import type { ReplantingRecord } from '../types/replanting.types';

type ReplantingRecordsTableProps = {
  records: ReplantingRecord[];
  onView: (record: ReplantingRecord) => void;
  onEdit: (record: ReplantingRecord) => void;
};

export function ReplantingRecordsTable({
  records,
  onView,
  onEdit,
}: ReplantingRecordsTableProps) {
  const t = useT();

  return (
    <section
      className={styles.card}
      aria-label={t('replanting.table.ariaLabel')}
    >
      <h2 className={styles.title}>
        {t('replanting.table.title')}
      </h2>

      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{t('replanting.table.recordId')}</th>
              <th scope="col">{t('replanting.table.plantingDate')}</th>
              <th scope="col">{t('replanting.table.site')}</th>
              <th scope="col">{t('replanting.table.species')}</th>
              <th scope="col">{t('replanting.table.treeCount')}</th>
              <th scope="col">{t('replanting.table.status')}</th>
              <th scope="col">{t('replanting.table.actions')}</th>
            </tr>
          </thead>

          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan={7} className={styles.emptyState}>
                  {t('replanting.table.empty')}
                </td>
              </tr>
            ) : (
              records.map((record) => (
                <tr key={record.id}>
                  <td>{record.id}</td>
                  <td>{record.plantingDate}</td>
                  <td>{record.site}</td>
                  <td>{record.species}</td>
                  <td>{record.treeCount}</td>

                  <td>
                    <span
                      className={`${styles.statusBadge} ${
                        record.status === 'Completed'
                          ? styles.completed
                          : record.status === 'In Progress'
                            ? styles.inProgress
                            : styles.pending
                      }`}
                    >
                      {record.status === 'Completed'
                        ? t('replanting.filters.completed')
                        : record.status === 'In Progress'
                          ? t('replanting.filters.inProgress')
                          : t('replanting.filters.pending')}
                    </span>
                  </td>

                  <td>
                    <div className={styles.actions}>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onView(record)}
                      >
                        {t('replanting.table.view')}
                      </Button>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => onEdit(record)}
                      >
                        {t('replanting.table.edit')}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
