'use client';

import { Button } from '@/shared/components/ui/Button';
import { useT } from '@/web-requirements/wr-08-multi-language';
import styles from './AuditPagination.module.css';

interface AuditPaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}

export function AuditPagination({ page, totalPages, pageSize, totalItems, onPageChange }: AuditPaginationProps) {
  const t = useT();

  if (totalItems === 0) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalItems);

  return (
    <nav className={styles.nav} aria-label={t('auditLog.pagination.label')}>
      <p>{t('auditLog.pagination.showing', { from, to, total: totalItems })}</p>

      <div className={styles.controls}>
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          {t('common.prev')}
        </Button>
        <span>{t('auditLog.pagination.page', { page, pages: totalPages })}</span>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          {t('common.next')}
        </Button>
      </div>
    </nav>
  );
}
