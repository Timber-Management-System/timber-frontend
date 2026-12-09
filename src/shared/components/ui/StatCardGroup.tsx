import { Children, type CSSProperties, type ReactNode } from 'react';

import styles from './StatCardGroup.module.css';

export interface StatCardGroupProps {
  children: ReactNode;
  layout?: 'auto' | 'row' | 'wrap';
  className?: string;
}

function columnsFor(count: number): number | 'wrap' {
  if (count <= 4) return Math.max(count, 1);
  if (count <= 8) return 4;
  return 'wrap';
}

export function StatCardGroup({
  children,
  layout = 'auto',
  className,
}: StatCardGroupProps) {
  const count = Children.toArray(children).length;

  const cols =
    layout === 'row'
      ? Math.max(count, 1)
      : layout === 'wrap'
        ? 'wrap'
        : columnsFor(count);

  const style = (
    cols === 'wrap' ? undefined : { '--cols': cols }
  ) as CSSProperties | undefined;

  const cls = [
    styles.group,
    cols === 'wrap' ? styles.wrap : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={cls} style={style}>
      {children}
    </div>
  );
}