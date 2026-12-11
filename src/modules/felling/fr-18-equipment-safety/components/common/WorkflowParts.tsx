'use client';

/**
 * Pieces of the "View record" popup shared by equipment usage and labour records:
 *   WorkflowNotices  locked / void / returned banners (+ action error)
 *   WorkflowHistory  created → submitted → approved / voided
 *   WorkflowFooter   Close + the workflow actions the user may take (proposal §12)
 */
import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';

import { useFr18T } from '../../i18n/t';
import {
  canApproveRecord,
  canEditRecord,
  canReturnRecord,
  canSubmitRecord,
  canVoidRecord,
  isOwnRecordToApprove,
} from '../../permissions/fr18-permissions';
import type { Fr18User } from '../../types/user.types';
import type { WorkflowRecord } from '../../types/workflow.types';
import { formatDate } from '../../utils/time';

import styles from './detail.module.css';

export type WorkflowAction = 'edit' | 'submit' | 'approve' | 'return' | 'void';

export function WorkflowNotices({
  record,
  user,
  actionFailed,
}: {
  record: WorkflowRecord;
  user: Fr18User;
  actionFailed?: boolean;
}) {
  const t = useFr18T();
  return (
    <>
      {actionFailed && (
        <p role="alert" className={styles.failed}>
          <Icon name="warning" size={16} />
          {t('common.actionError')}
        </p>
      )}
      {isOwnRecordToApprove(user, record) && (
        <p className={styles.returned} role="note">
          {t('workflow.selfApproval')}
        </p>
      )}
      {record.status === 'APPROVED' && (
        <p className={styles.locked}>
          <Icon name="shield" size={16} />
          {t('workflow.lockedApproved')}
        </p>
      )}
      {record.status === 'VOID' && record.voidReason && (
        <p className={styles.voided}>
          <strong>{t('workflow.voidReason')}:</strong> {record.voidReason}
        </p>
      )}
      {record.status === 'DRAFT' && record.returnNote && (
        <p className={styles.returned}>
          <strong>{t('workflow.returnNote')}:</strong> {record.returnNote}
        </p>
      )}
    </>
  );
}

export function WorkflowHistory({ record }: { record: WorkflowRecord }) {
  const t = useFr18T();
  const none = t('common.none');
  return (
    <>
      <h3 className={styles.historyTitle}>{t('workflow.history')}</h3>
      <ol className={styles.history}>
        <li>{t('workflow.historyCreated', { name: record.recordedBy, date: formatDate(record.createdAt) })}</li>
        {record.submittedAt && <li>{t('workflow.historySubmitted', { date: formatDate(record.submittedAt) })}</li>}
        {record.approvedAt && (
          <li>
            {t('workflow.historyApproved', { name: record.approvedBy ?? none, date: formatDate(record.approvedAt) })}
          </li>
        )}
        {record.status === 'VOID' && <li>{t('workflow.historyVoided', { name: record.voidedBy ?? none })}</li>}
      </ol>
    </>
  );
}

interface FooterProps {
  record: WorkflowRecord;
  user: Fr18User;
  busyAction: WorkflowAction | null;
  onAction: (action: WorkflowAction, record: WorkflowRecord) => void;
  onClose: () => void;
}

/** Read-only roles (Admin, Management, Compliance, Yard) and locked records only get "Close". */
export function WorkflowFooter({ record, user, busyAction, onAction, onClose }: FooterProps) {
  const t = useFr18T();
  const busy = busyAction !== null;
  return [
    <Button key="close" variant="secondary" onClick={onClose} disabled={busy}>
      {t('common.close')}
    </Button>,
    canVoidRecord(user.access, record) && (
      <Button key="void" variant="danger" onClick={() => onAction('void', record)} disabled={busy}>
        {t('workflow.actions.void')}
      </Button>
    ),
    canReturnRecord(user, record) && (
      <Button key="return" variant="secondary" onClick={() => onAction('return', record)} disabled={busy}>
        {t('workflow.actions.return')}
      </Button>
    ),
    canEditRecord(user.access, record) && (
      <Button key="edit" variant="secondary" onClick={() => onAction('edit', record)} disabled={busy}>
        {t('common.edit')}
      </Button>
    ),
    canSubmitRecord(user.access, record) && (
      <Button key="submit" onClick={() => onAction('submit', record)} loading={busyAction === 'submit'} disabled={busy}>
        {t('workflow.actions.submit')}
      </Button>
    ),
    canApproveRecord(user, record) && (
      <Button
        key="approve"
        leftIcon={<Icon name="check" />}
        onClick={() => onAction('approve', record)}
        disabled={busy}
      >
        {t('workflow.actions.approve')}
      </Button>
    ),
  ].filter(Boolean);
}
