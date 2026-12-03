import styles from '../styles/stock-overview.module.css';

export interface StockPaginationProps {
  page: number;
  totalPages: number;
  rangeStart: number;
  rangeEnd: number;
  total: number;
  onChange: (page: number) => void;
}

/** 1 … 4 5 6 … 12 style list: first, last, and the pages around the current one. */
export function getPageList(page: number, totalPages: number): (number | 'gap-left' | 'gap-right')[] {
  const wanted = new Set([1, totalPages, page - 1, page, page + 1]);
  const pages = Array.from(wanted)
    .filter((n) => n >= 1 && n <= totalPages)
    .sort((a, b) => a - b);
  const list: (number | 'gap-left' | 'gap-right')[] = [];
  pages.forEach((n, index) => {
    if (index > 0 && n - pages[index - 1] > 1) list.push(index === 1 ? 'gap-left' : 'gap-right');
    list.push(n);
  });
  return list;
}

export function StockPagination({ page, totalPages, rangeStart, rangeEnd, total, onChange }: StockPaginationProps) {
  return (
    <div className={styles.pagination}>
      <p className={styles.paginationInfo} aria-live="polite">
        {total === 0 ? 'Showing 0 of 0' : `Showing ${rangeStart}–${rangeEnd} of ${total}`}
      </p>
      <nav aria-label="Stock table pages">
        <ul className={styles.pageList}>
          <li>
            <button
              type="button"
              className={styles.pageButton}
              onClick={() => onChange(page - 1)}
              disabled={page <= 1}
              aria-label="Previous page"
            >
              ‹ Prev
            </button>
          </li>
          {getPageList(page, totalPages).map((item) =>
            typeof item === 'number' ? (
              <li key={item}>
                <button
                  type="button"
                  className={`${styles.pageButton} ${item === page ? styles.pageButtonActive : ''}`}
                  onClick={() => onChange(item)}
                  aria-label={`Page ${item}`}
                  aria-current={item === page ? 'page' : undefined}
                >
                  {item}
                </button>
              </li>
            ) : (
              <li key={item} className={styles.pageGap} aria-hidden="true">
                …
              </li>
            ),
          )}
          <li>
            <button
              type="button"
              className={styles.pageButton}
              onClick={() => onChange(page + 1)}
              disabled={page >= totalPages}
              aria-label="Next page"
            >
              Next ›
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
