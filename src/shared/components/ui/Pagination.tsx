'use client';

import { useT } from '@/web-requirements/wr-08-multi-language';

import styles from './Pagination.module.css';

import { PAGE_SIZES, pageButtons, pageRange } from './pagination-math';

export { PAGE_SIZES, pageButtons, pageRange };

/** The standard sizes, plus the current one when it is not among them (5 on phones). */
const sizeOptions = (current: number) => [...new Set([current, ...PAGE_SIZES])].sort((a, b) => a - b);

/**
 * Pager under a list: "Showing 11–20 of 57", rows per page, previous / page numbers / next.
 * DataTable adds it on its own; use it directly only for card grids and other non-table lists.
 */
export function Pagination({
  page,
  pageSize,
  total,
  onPage,
  onPageSize,
  label,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  onPageSize?: (size: number) => void;
  /** What the list holds, read by screen readers ("Pages of licence records"). */
  label?: string;
}) {
  const t = useT();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const { from, to } = pageRange(page, pageSize, total);

  return (
    <nav className={styles.pager} aria-label={label ?? t('ui.pagination')}>
      <span className={styles.range} aria-live="polite">
        {t('ui.rangeOf', { from, to, total })}
      </span>
      <div className={styles.controls}>
        {onPageSize && (
          <label className={styles.size}>
            <span>{t('ui.rowsPerPage')}</span>
            <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}>
              {sizeOptions(pageSize).map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>
        )}
        {pages > 1 && (
          <ol className={styles.pages}>
            <li>
              <button
                type="button"
                className={styles.step}
                onClick={() => onPage(page - 1)}
                disabled={page <= 1}
                aria-label={t('ui.previousPage')}
              >
                ‹
              </button>
            </li>
            {pageButtons(page, pages).map((n, i) =>
              n === 'gap' ? (
                <li key={`gap-${i}`} className={styles.gap} aria-hidden="true">
                  …
                </li>
              ) : (
                <li key={n}>
                  <button
                    type="button"
                    className={styles.number}
                    onClick={() => onPage(n)}
                    aria-current={n === page ? 'page' : undefined}
                    aria-label={t('ui.pageN', { page: n })}
                  >
                    {n}
                  </button>
                </li>
              ),
            )}
            <li>
              <button
                type="button"
                className={styles.step}
                onClick={() => onPage(page + 1)}
                disabled={page >= pages}
                aria-label={t('ui.nextPage')}
              >
                ›
              </button>
            </li>
          </ol>
        )}
      </div>
    </nav>
  );
}
