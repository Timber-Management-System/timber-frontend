'use client';

/** Confirmation popup for approve / return for correction / void (reason required for the last two). */
import { useFr18T } from '../../i18n/t';

import { ConfirmDialog } from './ConfirmDialog';

export type ConfirmKind = 'approve' | 'return' | 'void';

interface Props {
  confirm: { kind: ConfirmKind; reference: string } | null;
  onConfirm: (reason: string) => Promise<unknown>;
  onClose: () => void;
}

export function WorkflowConfirmDialog({ confirm, onConfirm, onClose }: Props) {
  const t = useFr18T();
  const kind = confirm?.kind;
  return (
    <ConfirmDialog
      open={confirm !== null}
      title={confirm ? t(`workflow.confirm.${confirm.kind}Title`, { reference: confirm.reference }) : ''}
      text={
        kind === 'approve'
          ? t('workflow.confirm.approveText')
          : kind === 'void'
            ? t('workflow.confirm.voidText')
            : undefined
      }
      reasonLabel={
        kind === 'return'
          ? t('workflow.confirm.returnLabel')
          : kind === 'void'
            ? t('workflow.confirm.voidLabel')
            : undefined
      }
      confirmLabel={kind ? t(`workflow.actions.${kind}`) : ''}
      confirmVariant={kind === 'void' ? 'danger' : 'primary'}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}
