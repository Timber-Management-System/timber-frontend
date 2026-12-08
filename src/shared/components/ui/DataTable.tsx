import type { ReactNode } from 'react';

import styles from './DataTable.module.css';

/**
 * The standard list table (same look on every page). Wide tables scroll sideways on phones (WR-01).
 * Use the exported class names for cells: `tableStyles.num` (right-aligned numbers),
 * `tableStyles.mono` (IDs like FP-2026-001), `tableStyles.ref` (an ID button that opens the record),
 * `tableStyles.actions` (the ••• column), `tableStyles.rowCrit` / `rowWarn` (row needs attention).
 *
 *   <DataTable caption={t('x.title')}><thead>…</thead><tbody>…</tbody></DataTable>
 */
export { styles as tableStyles };

export function DataTable({
  caption,
  minWidth = 720,
  children,
}: {
  /** Read by screen readers only. */
  caption: string;
  minWidth?: number;
  children: ReactNode;
}) {
  return (
    <div className={styles.wrap}>
      <table className={styles.table} style={{ minWidth }}>
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}
