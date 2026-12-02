'use client';

/**
 * Centred modal popup built on the native <dialog> element, so focus trapping, Escape, the background
 * overlay and returning focus to the opener all come from the browser.
 *   size="lg"  forms and record details (New / View / Edit)
 *   size="sm"  confirmations
 * Every FR-18 popup uses the same header (title + optional badge), scrolling body and footer actions.
 * Content is only rendered while open, so forms start fresh each time.
 */
import { useEffect, useId, useRef, type ReactNode } from 'react';

import styles from './Dialog.module.css';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Small line under the title, e.g. a status badge. */
  meta?: ReactNode;
  size?: 'sm' | 'lg';
  /** Prevent closing (Escape / overlay click) while an action is running. */
  busy?: boolean;
  /** Action buttons. Put Cancel / Close first and the main action last. */
  footer?: ReactNode;
  children: ReactNode;
}

export function Dialog({ open, onClose, title, meta, size = 'lg', busy = false, footer, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${styles[size]}`}
      aria-labelledby={titleId}
      onClose={() => {
        if (open) onClose();
      }}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClick={(event) => {
        // A click on the <dialog> element itself (not its content) is a click on the overlay.
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      {open && (
        <div className={styles.inner}>
          <header className={styles.header}>
            <h2 id={titleId} className={styles.title}>
              {title}
            </h2>
            {meta}
          </header>
          <div className={styles.body}>{children}</div>
          {footer && <footer className={styles.footer}>{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
