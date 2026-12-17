'use client';

import { useEffect } from 'react';

import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type { ToastMessage } from '../types';

import { StockIcon } from './StockIcons';
import styles from '../styles/stock-overview.module.css';

const TONE = { success: styles.toastSuccess, error: styles.toastError, info: styles.toastInfo } as const;
const ICON = { success: 'check', error: 'warning', info: 'info' } as const;

/** Small status message. Errors are announced immediately; others politely. Auto-hides after 6 seconds. */
export function StockToast({ toast, onDismiss }: { toast: ToastMessage | null; onDismiss: () => void }) {
  const t = useT();
  const id = toast?.id;
  useEffect(() => {
    if (id === undefined) return;
    const timer = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(timer);
  }, [id, onDismiss]);

  if (!toast) return null;
  return (
    <div className={`${styles.toast} ${TONE[toast.tone]}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
      <Icon name={ICON[toast.tone]} size={18} />
      <p className={styles.toastText}>{toast.text}</p>
      <button type="button" className={styles.toastClose} onClick={onDismiss} aria-label={t('stockOverview.toast.dismiss')}>
        <StockIcon name="close" size={16} />
      </button>
    </div>
  );
}
