'use client';

/** "View" (everyone who can read) and "Edit" (only when allowed) buttons at the end of a table row. */
import { Button } from '@/shared/components/ui/Button';

import { t } from '../../i18n/t';

import styles from './table.module.css';

interface Props {
  reference: string;
  canEdit: boolean;
  onView: () => void;
  onEdit: () => void;
}

export function RowActions({ reference, canEdit, onView, onEdit }: Props) {
  return (
    <td className={styles.actions}>
      <Button variant="secondary" size="sm" onClick={onView} aria-label={`${t('common.view')} ${reference}`}>
        {t('common.view')}
      </Button>
      {canEdit && (
        <Button variant="ghost" size="sm" onClick={onEdit} aria-label={`${t('common.edit')} ${reference}`}>
          {t('common.edit')}
        </Button>
      )}
    </td>
  );
}

/** Reference cell: a link-style button that opens the View popup. */
export function ReferenceCell({ reference, onView }: { reference: string; onView: () => void }) {
  return (
    <th scope="row" className={styles.ref}>
      <button type="button" className={styles.refButton} onClick={onView}>
        {reference}
      </button>
    </th>
  );
}
