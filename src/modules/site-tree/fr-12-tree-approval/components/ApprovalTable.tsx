'use client';

/**
 * FR-12 Tree approval queue: approve a surveyed tree for felling, or reject it with a reason (BR-07).
 * BR-01 (permit quota) and BR-02 (protected species) are checked by the API and shown here.
 */
import { useState } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Badge, type BadgeTone } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { useTrees } from '../hooks/useTrees';
import type { Tree, TreeStatus } from '../types/tree';

import styles from './ApprovalTable.module.css';

const TONE: Record<TreeStatus, BadgeTone> = { PENDING: 'warn', APPROVED: 'ok', REJECTED: 'crit' };
const STATUS_KEY: Record<TreeStatus, string> = {
  PENDING: 'status.pending',
  APPROVED: 'status.approved',
  REJECTED: 'status.rejected',
};

export function ApprovalTable() {
  const t = useT();
  const canApprove = usePermission('trees-felling', 'A');
  const { trees, loading, loadFailed, approve, reject } = useTrees();
  const [rejectTarget, setRejectTarget] = useState<Tree | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'crit'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function handleApprove(tree: Tree) {
    setBusyId(tree.id);
    setMessage(null);
    const problem = await approve(tree.id);
    setBusyId(null);
    setMessage(
      problem
        ? { tone: 'crit', text: t(`treeApproval.errors.${problem}`, { tree: tree.treeCode }) }
        : { tone: 'ok', text: t('treeApproval.approved', { tree: tree.treeCode }) },
    );
  }

  const pending = trees.filter((tree) => tree.status === 'PENDING').length;

  return (
    <div className={styles.page}>
      <PageHeader
        breadcrumb={[{ label: t('siteLot.module') }, { label: t('treeApproval.title') }]}
        title={t('treeApproval.title')}
        description={t('treeApproval.description', { count: pending })}
      />

      <div className={styles.message} aria-live="polite">
        {message && <Callout tone={message.tone}>{message.text}</Callout>}
        {loadFailed && <Callout tone="crit">{t('common.loadError')}</Callout>}
      </div>

      <section className={styles.card} aria-label={t('treeApproval.title')}>
        {loading ? (
          <p className={styles.empty}>{t('common.loading')}</p>
        ) : trees.length === 0 ? (
          <p className={styles.empty}>{t('common.noRecords')}</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{t('treeApproval.col.tree')}</th>
                  <th scope="col">{t('treeApproval.col.species')}</th>
                  <th scope="col">{t('treeApproval.col.lot')}</th>
                  <th scope="col">{t('treeApproval.col.volume')}</th>
                  <th scope="col">{t('treeApproval.col.permit')}</th>
                  <th scope="col">{t('treeApproval.col.status')}</th>
                  <th scope="col">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {trees.map((tree) => (
                  <tr key={tree.id}>
                    <td className={styles.code}>{tree.treeCode}</td>
                    <td>{tree.species}</td>
                    <td>{tree.lot}</td>
                    <td>{tree.volumeM3}</td>
                    <td className={styles.code}>{tree.permitId}</td>
                    <td>
                      <Badge tone={TONE[tree.status]}>{t(STATUS_KEY[tree.status])}</Badge>
                    </td>
                    <td>
                      {tree.status === 'PENDING' && canApprove && (
                        <div className={styles.actions}>
                          <Button size="sm" loading={busyId === tree.id} onClick={() => handleApprove(tree)}>
                            {t('common.approve')}
                            <span className="sr-only"> {tree.treeCode}</span>
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => setRejectTarget(tree)}>
                            {t('common.reject')}
                            <span className="sr-only"> {tree.treeCode}</span>
                          </Button>
                        </div>
                      )}
                      {tree.status === 'REJECTED' && (
                        <span className={styles.reason}>
                          {t('treeApproval.reasonLabel')}: {tree.rejectReason}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={rejectTarget !== null}
        onClose={() => setRejectTarget(null)}
        title={t('treeApproval.rejectTitle', { tree: rejectTarget?.treeCode ?? '' })}
        description={t('treeApproval.rejectDescription')}
        confirmLabel={t('common.reject')}
        tone="danger"
        reason={{ label: t('common.reason'), required: true }}
        onConfirm={async (reason) => {
          if (rejectTarget) {
            await reject(rejectTarget.id, reason);
            setMessage({ tone: 'ok', text: t('treeApproval.rejected', { tree: rejectTarget.treeCode }) });
          }
        }}
      />
    </div>
  );
}
