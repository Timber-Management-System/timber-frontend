'use client';

import { useEffect } from 'react';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import { Glyph } from './InspectionIcons';

import styles from '../styles/quality-grading.module.css';

export interface ToastMessage {
  id: number;
  tone: 'success' | 'error';
  message: string;
}

const AUTO_DISMISS_MS = 6000;

/** Small notification (the repo has no shared toast yet). Announced to screen readers, closes itself. */
export function InspectionToast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  const t = useT();
  const id = toast?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = setTimeout(onDismiss, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [id, onDismiss]);

  return (
    <div className={styles.toastRegion} role={toast?.tone === 'error' ? 'alert' : 'status'} aria-live="polite">
      {toast && (
        <div className={`${styles.toast} ${toast.tone === 'error' ? styles.toastError : styles.toastSuccess}`}>
          <Glyph name={toast.tone === 'error' ? 'closeCircle' : 'tick'} size={18} />
          <p className={styles.toastText}>{toast.message}</p>
          <button type="button" className={styles.toastClose} onClick={onDismiss} aria-label={t('qualityGrading.toast.dismiss')}>
            <Glyph name="close" size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
