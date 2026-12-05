'use client';

import { Button } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './AccountingExportPage.module.css';

export interface TablePaginationProps {
  ariaLabel: string;
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}

export function TablePagination({ ariaLabel, page, pageSize, totalItems, onPageChange }: TablePaginationProps) {
  const t = useT();
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const from = (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, totalItems);

  return (
    <nav className={styles.pagination} aria-label={ariaLabel}>
      <span className={styles.paginationInfo}>
        {t('accountingExport.pagination.showing', { from, to, total: totalItems })}
      </span>
      {totalPages > 1 && (
        <div className={styles.paginationButtons}>
          <Button
            variant="secondary"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          >
            {t('accountingExport.pagination.prev')}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          >
            {t('accountingExport.pagination.next')}
          </Button>
        </div>
      )}
    </nav>
  );
}
