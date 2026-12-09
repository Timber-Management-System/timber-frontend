'use client';

/** "View" (everyone who can read) and "Edit" (only when allowed) buttons at the end of a table row. */
import { Button } from '@/shared/components/ui/Button';
import { tableStyles } from '@/shared/components/ui/DataTable';

import { useFr18T } from '../../i18n/t';

import styles from './tab.module.css';

interface Props {
  reference: string;
  canEdit: boolean;
  onView: () => void;
  onEdit: () => void;
}

export function RowActions({ reference, canEdit, onView, onEdit }: Props) {
  const t = useFr18T();
  return (
    <td className={`${tableStyles.actions} ${styles.rowActions}`}>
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

/** First column: the reference, as a link-style button that opens the View popup. */
export function ReferenceCell({ reference, onView }: { reference: string; onView: () => void }) {
  return (
    <th scope="row">
      <button type="button" className={tableStyles.ref} onClick={onView}>
        {reference}
      </button>
    </th>
  );
}
