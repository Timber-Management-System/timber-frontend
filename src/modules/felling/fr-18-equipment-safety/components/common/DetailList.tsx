/** Read-only label/value grid used by every "View record" popup. */
import type { ReactNode } from 'react';

import { t } from '../../i18n/t';

import styles from './detail.module.css';

export function DetailList({ children }: { children: ReactNode }) {
  return <dl className={styles.list}>{children}</dl>;
}

interface DetailItemProps {
  label: string;
  /** Text value; empty → '—'. Use children instead for badges. */
  value?: string;
  mono?: boolean;
  /** Span both columns (long text). */
  wide?: boolean;
  children?: ReactNode;
}

export function DetailItem({ label, value, mono, wide, children }: DetailItemProps) {
  return (
    <div className={`${styles.item} ${wide ? styles.wide : ''}`}>
      <dt>{label}</dt>
      <dd className={[mono && styles.mono, wide && styles.longText].filter(Boolean).join(' ') || undefined}>
        {children ?? (value || t('common.none'))}
      </dd>
    </div>
  );
}

/** Heading that splits a long detail view into parts. */
export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h3 className={styles.sectionTitle}>{title}</h3>
      {children}
    </section>
  );
}
