import { Button } from '@/shared/components/ui/Button';
import styles from './AuditPagination.module.css';

interface AuditPaginationProps {
  page: number;
  totalPages: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}

export function AuditPagination({ page, totalPages, pageSize, totalItems, onPageChange }: AuditPaginationProps) {
  if (totalItems === 0) return null;

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalItems);

  return (
    <nav className={styles.nav} aria-label="Audit log pages">
      <p>
        Showing {from}–{to} of {totalItems} entries
      </p>

      <div className={styles.controls}>
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <span>
          Page {page} of {totalPages}
        </span>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}