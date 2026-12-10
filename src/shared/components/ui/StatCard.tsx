import Link from 'next/link';
import type { ReactNode } from 'react';

import styles from './StatCard.module.css';

export type StatCardTone =
  | 'neutral'
  | 'primary'
  | 'success'
  | 'warning'
  | 'attention'
  | 'danger'
  | 'info';

export interface StatCardProps {
  title: string;
  value: ReactNode;
  unit?: string;
  icon: ReactNode;
  subtitle?: ReactNode;
  tone?: StatCardTone;
  progress?: number;
  href?: string;
  onClick?: () => void;
  className?: string;
}

export function StatCard({
  title,
  value,
  unit,
  icon,
  subtitle,
  tone = 'neutral',
  progress,
  href,
  onClick,
  className,
}: StatCardProps) {
  const clickable = Boolean(href || onClick);

  const cls = [
    styles.card,
    styles[tone],
    clickable ? styles.clickable : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  const validProgress =
    typeof progress === 'number' && Number.isFinite(progress)
      ? Math.min(100, Math.max(0, progress))
      : undefined;

  const content = (
    <>
      <span className={styles.header}>
        <span className={styles.title}>{title}</span>
        <span className={styles.badge} aria-hidden="true">
          {icon}
        </span>
      </span>

      <span className={styles.body}>
        <span className={styles.value}>
          {value}
          {unit && <small className={styles.unit}>{unit}</small>}
        </span>

        {subtitle && <span className={styles.subtitle}>{subtitle}</span>}

        {validProgress !== undefined && (
          <span
            className={styles.progressTrack}
            role="progressbar"
            aria-label={`${title} progress`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={validProgress}
          >
            <span
              className={`${styles.progressFill} ${styles[`progress${tone.charAt(0).toUpperCase()}${tone.slice(1)}`]}`}
              style={{ width: `${validProgress}%` }}
            />
          </span>
        )}
      </span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={cls}>
        {content}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {content}
      </button>
    );
  }

  return <div className={cls}>{content}</div>;
}