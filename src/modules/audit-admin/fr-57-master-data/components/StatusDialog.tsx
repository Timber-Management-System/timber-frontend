'use client';

/** Confirms deactivating or reactivating a master data entry (BR-09: nothing is deleted). */
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { useT } from '@/web-requirements/wr-08-multi-language';

export function StatusDialog({
  name,
  active,
  errorText,
  onClose,
  onConfirm,
}: {
  name: string;
  /** The entry's state now. */
  active: boolean;
  errorText?: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const t = useT();
  return (
    <ConfirmDialog
      open
      onClose={onClose}
      title={t(active ? 'masterData.lists.deactivateTitle' : 'masterData.lists.reactivateTitle', { name })}
      description={t(active ? 'masterData.lists.deactivateText' : 'masterData.lists.reactivateText')}
      confirmLabel={t(active ? 'masterData.grades.deactivate' : 'masterData.grades.reactivate')}
      errorText={errorText}
      onConfirm={onConfirm}
    />
  );
}
