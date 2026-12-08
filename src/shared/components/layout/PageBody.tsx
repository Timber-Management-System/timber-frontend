import type { ReactNode } from 'react';

import styles from './PageBody.module.css';

/**
 * Standard page padding and spacing, so every screen lines up the same way under the top bar
 * (desktop 24/28px, phones 18/14px). Put <PageHeader> first inside it.
 *
 *   <PageBody><PageHeader … /><StatTiles … /><FilterBar … /><DataTable … /></PageBody>
 */
export function PageBody({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return <div className={[styles.body, narrow ? styles.narrow : ''].join(' ')}>{children}</div>;
}

/** Vertical stack of page sections with the standard gap. */
export function Stack({ children, gap = 'md' }: { children: ReactNode; gap?: 'sm' | 'md' | 'lg' }) {
  return <div className={[styles.stack, styles[gap]].join(' ')}>{children}</div>;
}

/** Two columns on desktop (main + side panel), one on phones. */
export function SplitLayout({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className={styles.split}>
      <div className={styles.splitMain}>{main}</div>
      <aside className={styles.splitSide}>{side}</aside>
    </div>
  );
}
