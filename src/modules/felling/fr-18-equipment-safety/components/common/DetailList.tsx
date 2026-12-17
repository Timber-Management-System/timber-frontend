/**
 * Read-only fields in every "View record" popup.
 * Short values use the shared DetailList (two columns, one on phones). Long free text (description, notes)
 * follows below as label + paragraph, because a right-aligned value in a row is hard to read when it is long.
 */
import type { ReactNode } from 'react';

import { tableStyles } from '@/shared/components/ui/DataTable';
import { DetailList } from '@/shared/components/ui/DetailList';

import { useFr18T } from '../../i18n/t';

import styles from './detail.module.css';

export interface DetailEntry {
  label: string;
  /** Empty → '-'. */
  value?: ReactNode;
  /** IDs, times and numbers (JetBrains Mono). */
  mono?: boolean;
  /** Free text that can run to several lines. */
  long?: boolean;
  hidden?: boolean;
}

const isEmpty = (value: ReactNode) => value === undefined || value === null || value === '';

export function Details({ items }: { items: DetailEntry[] }) {
  const t = useFr18T();
  const shown = items.filter((item) => !item.hidden);
  const short = shown.filter((item) => !item.long);
  const long = shown.filter((item) => item.long);
  const show = (item: DetailEntry) =>
    isEmpty(item.value) ? (
      t('common.none')
    ) : item.mono ? (
      <span className={tableStyles.mono}>{item.value}</span>
    ) : (
      item.value
    );

  return (
    <div className={styles.details}>
      {short.length > 0 && (
        <DetailList columns={2} items={short.map((item) => ({ label: item.label, value: show(item) }))} />
      )}
      {long.map((item) => (
        <div key={item.label} className={styles.longItem}>
          <p className={styles.longLabel}>{item.label}</p>
          <p className={styles.longText}>{show(item)}</p>
        </div>
      ))}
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
