import { getPageItems } from '../utils/inspection-helpers';
import { Glyph } from './InspectionIcons';

import styles from '../styles/quality-grading.module.css';

interface InspectionPaginationProps {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  pageSizeOptions: readonly number[];
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}

/** "Showing 1–5 of 42", Prev, page numbers, Next, and a rows-per-page choice. */
export function InspectionPagination({
  page,
  pageCount,
  pageSize,
  total,
  pageSizeOptions,
  onPageChange,
  onPageSizeChange,
}: InspectionPaginationProps) {
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <div className={styles.pagination}>
      <p className={styles.paginationSummary} aria-live="polite">
        {total === 0 ? 'Showing 0 of 0' : `Showing ${first}–${last} of ${total}`}
      </p>

      <div className={styles.paginationRight}>
        <label className={styles.pageSize}>
          <span>Rows per page</span>
          <select
            className={`${styles.control} ${styles.controlSm}`}
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
          >
            {pageSizeOptions.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>

        <nav aria-label="Pagination">
          <ul className={styles.pageList}>
            <li>
              <button
                type="button"
                className={styles.pageButton}
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
              >
                <Glyph name="chevronLeft" size={14} />
                Prev
              </button>
            </li>
            {getPageItems(page, pageCount).map((item, index) =>
              item === 'gap' ? (
                <li key={`gap-${index}`} className={styles.pageGap} aria-hidden="true">
                  …
                </li>
              ) : (
                <li key={item}>
                  <button
                    type="button"
                    className={`${styles.pageButton} ${styles.pageNumber} ${item === page ? styles.pageCurrent : ''}`}
                    onClick={() => onPageChange(item)}
                    aria-label={`Page ${item}`}
                    aria-current={item === page ? 'page' : undefined}
                  >
                    {item}
                  </button>
                </li>
              ),
            )}
            <li>
              <button
                type="button"
                className={styles.pageButton}
                onClick={() => onPageChange(page + 1)}
                disabled={page >= pageCount}
              >
                Next
                <Glyph name="chevronRight" size={14} />
              </button>
            </li>
          </ul>
        </nav>
      </div>
    </div>
  );
}
