'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

import styles from './HelpTip.module.css';
import { Icon } from './Icon';

/**
 * A small "?" next to a heading that explains what the feature is for, in plain words.
 * Click or tap opens it, Escape or a click elsewhere closes it; screen readers hear it as a
 * disclosure ("What is this?, collapsed").
 *
 *   <h2>{t('traceAudit.trace.title')} <HelpTip label={t('ui.whatIsThis')}>{t('traceAudit.trace.help')}</HelpTip></h2>
 */
export function HelpTip({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <span className={styles.wrap} ref={wrap}>
      <button
        type="button"
        className={styles.button}
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="help" size={16} />
      </button>
      <span id={id} className={styles.panel} hidden={!open} role="note">
        {children}
      </span>
    </span>
  );
}
