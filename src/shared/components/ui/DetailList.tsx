import type { ReactNode } from 'react';

import styles from './DetailList.module.css';

/**
 * Label / value pairs for a details popup or summary panel.
 *   <DetailList items={[{ label: t('x.permit'), value: <span className={tableStyles.mono}>FP-2026-001</span> }]} />
 */
export function DetailList({
  items,
  columns = 1,
}: {
  items: { label: string; value: ReactNode; hidden?: boolean }[];
  columns?: 1 | 2;
}) {
  return (
    <dl className={[styles.list, columns === 2 ? styles.two : ''].join(' ')}>
      {items
        .filter((item) => !item.hidden)
        .map((item) => (
          <div key={item.label} className={styles.row}>
            <dt>{item.label}</dt>
            <dd>{item.value ?? '-'}</dd>
          </div>
        ))}
    </dl>
  );
}
