'use client';

/**
 * S-19.2 / S-19.3 trace result: one column per step of the chain, permit on the left and customer
 * on the right. Every record is a button, so the user can keep tracing from any point.
 */
import { useState } from 'react';

import { formatDate, formatNumber } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { KIND_ORDER, type NodeKind, type TraceNode, type TraceResult } from '../utils/trace';

import styles from './Traceability.module.css';

const MAX_SHOWN = 6;

export function TraceChain({ result, onPick }: { result: TraceResult; onPick: (id: string) => void }) {
  const t = useT();
  const locale = useLocale();
  const kinds = KIND_ORDER.filter((k) => result.chain[k].length > 0);
  // Columns opened with "See N more"; they fold again when another record is traced.
  const [opened, setOpened] = useState<{ from: string; kinds: NodeKind[] }>({ from: '', kinds: [] });
  const isOpen = (kind: NodeKind) => opened.from === result.start.id && opened.kinds.includes(kind);
  const toggle = (kind: NodeKind) =>
    setOpened((prev) => {
      const current = prev.from === result.start.id ? prev.kinds : [];
      return {
        from: result.start.id,
        kinds: current.includes(kind) ? current.filter((k) => k !== kind) : [...current, kind],
      };
    });

  const detail = (n: TraceNode) => {
    const bits = [n.sub];
    if (n.kind === 'BATCH' && n.m3) bits.push(`${formatNumber(n.m3, locale, 2)} m³`);
    if (n.date) bits.push(formatDate(n.date, locale));
    return bits.filter(Boolean).join(' · ');
  };

  return (
    <ol className={styles.chain} aria-label={t('traceAudit.trace.chainLabel', { id: result.start.label })}>
      {kinds.map((kind) => {
        const list = result.chain[kind];
        return (
          <li key={kind} className={styles.step}>
            <h3 className={styles.stepTitle}>
              {t(`traceAudit.kind.${kind}`)} <span className={styles.count}>{list.length}</span>
            </h3>
            <ul className={styles.stepList}>
              {(isOpen(kind) ? list : list.slice(0, MAX_SHOWN)).map((n) => {
                const current = n.id === result.start.id;
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      className={`${styles.nodeBtn} ${current ? styles.nodeCurrent : ''}`}
                      aria-current={current ? 'true' : undefined}
                      onClick={() => onPick(n.id)}
                      title={t('traceAudit.trace.traceFrom', { id: n.label })}
                    >
                      <span className={kind === 'CUSTOMER' ? styles.nodeName : styles.nodeId}>{n.label}</span>
                      <span className={styles.nodeSub}>{detail(n)}</span>
                    </button>
                  </li>
                );
              })}
              {list.length > MAX_SHOWN && (
                <li>
                  <button
                    type="button"
                    className={styles.more}
                    aria-expanded={isOpen(kind)}
                    onClick={() => toggle(kind)}
                  >
                    {isOpen(kind)
                      ? t('traceAudit.trace.less')
                      : t('traceAudit.trace.more', { count: list.length - MAX_SHOWN })}
                  </button>
                </li>
              )}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
