'use client';

import {
  Children,
  cloneElement,
  isValidElement,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react';

import { useMediaQuery } from '@/shared/hooks/useMediaQuery';

import styles from './DataTable.module.css';
import { Pagination } from './Pagination';

/**
 * THE list table: every register and report uses it, so tables look and behave the same everywhere.
 *
 *   <DataTable caption={t('x.title')}>
 *     <thead>…</thead>
 *     <tbody>{rows.map((r) => <tr key={r.id}>…</tr>)}</tbody>
 *   </DataTable>
 *
 * What you get without extra code:
 *   - Pages of 10 rows with a pager ("Showing 11–20 of 57", rows per page). Pass `pageSize={false}`
 *     for short fixed tables (totals, line items on a document). The page goes back to 1 when the
 *     number of rows changes (e.g. after a filter).
 *   - Phones (WR-01): pages of 5 rows, so the pager is close. Each row becomes its own card; every
 *     value has its column heading above it, in two columns; the first cell (ID or name) spans the
 *     card. Add `tableStyles.full` to a cell that should span the card too (long names, notes).
 *     `mobile="scroll"` keeps the sideways-scrolling table instead (wide numeric grids).
 *   - `empty`: shown in place of the table when there are no rows (use <EmptyState>).
 *
 * Cell classes: `tableStyles.num` (right-aligned numbers), `.mono` (IDs like FP-2026-001), `.ref`
 * (an ID button that opens the record), `.link` (the same for a name), `.strong`, `.sub` (second line), `.actions` (the ••• column),
 * `.full` (spans the whole card on phones),
 * row classes `.rowCrit` / `.rowWarn` (row needs attention).
 */
export { styles as tableStyles };

/** Phone card lists show a few rows, then the pager (a page of 10 cards is a long scroll). */
const PHONE_PAGE_SIZE = 5;
const PHONE_QUERY = '(max-width: 640px)';

type Element = ReactElement<{ children?: ReactNode }>;

export function DataTable({
  caption,
  minWidth = 720,
  pageSize: initialPageSize = 10,
  mobile = 'cards',
  empty,
  children,
}: {
  /** Read by screen readers only. */
  caption: string;
  minWidth?: number;
  /** Rows per page; `false` shows every row (documents, totals). */
  pageSize?: number | false;
  mobile?: 'cards' | 'scroll';
  /** Shown instead of the table when the body has no rows. */
  empty?: ReactNode;
  children: ReactNode;
}) {
  const tableRef = useRef<HTMLTableElement>(null);
  const phoneCards = useMediaQuery(PHONE_QUERY) && mobile === 'cards';
  // Until someone picks "Rows per page", phones use the shorter page.
  const [chosenSize, setChosenSize] = useState<number | null>(null);
  const defaultSize = initialPageSize || 0;
  const pageSize = chosenSize ?? (phoneCards && defaultSize ? Math.min(defaultSize, PHONE_PAGE_SIZE) : defaultSize);
  const parts = Children.toArray(children).filter(isValidElement) as Element[];
  const body = parts.find((part) => part.type === 'tbody');
  const rows = body ? Children.toArray(body.props.children) : [];
  const total = rows.length;

  // Back to page 1 whenever the number of rows changes (a filter or search ran).
  const [paging, setPaging] = useState({ page: 1, total });
  const pages = pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 1;
  const page = paging.total === total ? Math.min(paging.page, pages) : 1;
  const paged = Boolean(pageSize) && total > Math.min(pageSize, 10);

  const visible = pageSize && paged ? rows.slice((page - 1) * pageSize, page * pageSize) : rows;
  const content = parts.map((part) => (part === body ? cloneElement(part, { key: 'tbody' }, visible) : part));

  const showEmpty = Boolean(body && total === 0 && empty);
  // Re-run when the table appears: a list that loads its rows starts out as the empty state.
  useMobileLabels(tableRef, mobile === 'cards' && !showEmpty);

  if (showEmpty) return <>{empty}</>;

  return (
    <div className={[styles.frame, mobile === 'cards' ? styles.frameCards : ''].join(' ')}>
      <div className={[styles.wrap, mobile === 'cards' ? styles.cards : ''].join(' ')}>
        <table ref={tableRef} className={styles.table} style={{ '--table-min': `${minWidth}px` } as CSSProperties}>
          <caption className="sr-only">{caption}</caption>
          {content}
        </table>
      </div>
      {paged && pageSize > 0 && (
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          onPage={(next) => setPaging({ page: next, total })}
          onPageSize={(size) => {
            setChosenSize(size);
            setPaging({ page: 1, total });
          }}
          label={caption}
        />
      )}
    </div>
  );
}

/**
 * Copies each column heading onto its cells as `data-label`, which the phone card layout shows in
 * front of the value, and marks one-amount totals rows (`data-sum`). Watches the table so rows added later (filters, paging, live updates) get labels too.
 */
function useMobileLabels(ref: React.RefObject<HTMLTableElement | null>, enabled: boolean) {
  useEffect(() => {
    const table = ref.current;
    if (!enabled || !table) return;
    const apply = () => {
      const headings: string[] = [];
      table.querySelectorAll('thead tr:last-child th').forEach((th) => {
        const span = (th as HTMLTableCellElement).colSpan || 1;
        const text = (th.textContent ?? '').trim();
        for (let i = 0; i < span; i += 1) headings.push(text);
      });
      table.querySelectorAll('tbody tr, tfoot tr').forEach((tr) => {
        const cells = (tr as HTMLTableRowElement).cells;
        // A totals line ("Subtotal" across the columns, then one amount) reads as one line on phones.
        const sum = cells.length === 2 && cells[0].colSpan > 1;
        if (sum !== tr.hasAttribute('data-sum')) tr.toggleAttribute('data-sum', sum);
        let column = 0;
        Array.from(cells).forEach((cell) => {
          const label = headings[column] ?? '';
          if (cell.getAttribute('data-label') !== label) cell.setAttribute('data-label', label);
          column += cell.colSpan || 1;
        });
      });
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(table, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [ref, enabled]);
}
