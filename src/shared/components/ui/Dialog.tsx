'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';

import styles from './Dialog.module.css';
import { Icon } from './Icon';

/**
 * Modal dialog (wireframe section 18 "Manage popups"). Uses the native <dialog> element, so focus
 * is trapped and Escape closes it. Clicking outside the popup does NOT close it (people lose typed data
 * that way): only the close button, Cancel or Escape do.
 *
 *   <Dialog open={open} onClose={() => setOpen(false)} title={t('users.addUser')}
 *     footer={<><Button variant="secondary" onClick={close}>{t('common.cancel')}</Button><Button>{t('common.save')}</Button></>}>
 *     …form fields…
 *   </Dialog>
 */
export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  /** Small green label above the title, e.g. the module name ("Inventory control"). */
  eyebrow?: ReactNode;
  description?: ReactNode;
  /** Fixed band under the header that doesn't scroll, e.g. a <Stepper>. */
  subheader?: ReactNode;
  children?: ReactNode;
  /** Buttons on the right of the footer (main action last). */
  footer?: ReactNode;
  /** Footer content on the left, e.g. a Cancel button. */
  footerStart?: ReactNode;
  /** 'sections' gives the body the page colour, so <FormSection> cards stand out. */
  bodyTone?: 'plain' | 'sections';
  size?: 'sm' | 'md' | 'lg';
  closeLabel?: string;
  /** Set false for dialogs that must not close by accident (e.g. while saving). */
  dismissible?: boolean;
  closeOnEscape?: boolean;
}

export function Dialog({
  open,
  onClose,
  title,
  eyebrow,
  description,
  subheader,
  children,
  footer,
  footerStart,
  bodyTone = 'plain',
  size = 'md',
  closeLabel = 'Close',
  dismissible = true,
  closeOnEscape = true,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descId = useId();

  // Keep the native dialog in sync with the `open` prop.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={[styles.dialog, styles[size]].join(' ')}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      onCancel={(e) => {
  e.preventDefault();
  if (dismissible && closeOnEscape) onClose();
}}
    >
      {open && (
        <div className={styles.panel}>
          <header className={styles.head}>
            <div>
              {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
              <h2 id={titleId} className={styles.title}>
                {title}
              </h2>
              {description && (
                <p id={descId} className={styles.description}>
                  {description}
                </p>
              )}
            </div>
            {dismissible && (
              <button type="button" className={styles.close} aria-label={closeLabel} onClick={onClose}>
                <Icon name="close" size={18} />
              </button>
            )}
          </header>
          {subheader && <div className={styles.subheader}>{subheader}</div>}
          {children && (
            <div className={[styles.body, bodyTone === 'sections' && styles.bodySections].filter(Boolean).join(' ')}>
              {children}
            </div>
          )}
          {(footer || footerStart) && (
            <footer className={styles.foot}>
              {footerStart && <div className={styles.footStart}>{footerStart}</div>}
              {footer}
            </footer>
          )}
        </div>
      )}
    </dialog>
  );
}
