'use client';

/**
 * Every FR-18 popup, on the shared Dialog (docs/design-system.md): module name as eyebrow, title, an optional
 * badge line under it, a scrolling body and footer actions.
 *   size="lg"  forms and record details (New / View / Edit)
 *   size="sm"  confirmations
 * Content is only rendered while open, so forms start fresh each time.
 */
import type { ReactNode } from 'react';

import { Dialog as SharedDialog } from '@/shared/components/ui/Dialog';

import { useFr18T } from '../../i18n/t';

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Small line under the title, e.g. a status badge. */
  meta?: ReactNode;
  size?: 'sm' | 'lg';
  /** Prevent closing while an action is running. */
  busy?: boolean;
  /** Action buttons. Put Cancel / Close first and the main action last. */
  footer?: ReactNode;
  children: ReactNode;
}

export function Dialog({ open, onClose, title, meta, size = 'lg', busy = false, footer, children }: DialogProps) {
  const t = useFr18T();
  return (
    <SharedDialog
      open={open}
      onClose={onClose}
      title={title}
      eyebrow={t('page.title')}
      description={meta}
      size={size}
      dismissible={!busy}
      closeLabel={t('common.close')}
      footer={footer}
    >
      {children}
    </SharedDialog>
  );
}
