'use client';

import { useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { TextField } from '@/shared/components/ui/TextField';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { getApprovalChecks } from '../api/trees';
import type { Tree } from '../types/tree';

import { treeStatusKey, treeTone } from './status';
import styles from './TreeReviewDialog.module.css';

interface TreeReviewDialogProps {
  tree: Tree;
  /** True when the user may approve/reject and the tree is still pending. */
  canDecide: boolean;
  error: string | null;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onApprove: () => void;
  onReject: (reason: string) => void;
  onClose: () => void;
}

export function TreeReviewDialog({
  tree,
  canDecide,
  error,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onApprove,
  onReject,
  onClose,
}: TreeReviewDialogProps) {
  const t = useT();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  const checks = getApprovalChecks(tree);
  const allPassed = checks.every((c) => c.passed);

  const rows: [string, string][] = [
    [t('treeApproval.review.species'), tree.species],
    [t('treeApproval.review.siteLot'), `${tree.lot} (${tree.site})`],
    [t('treeApproval.review.gps'), tree.gps],
    [t('treeApproval.review.girthHeight'), `${tree.girthCm} cm / ${tree.heightM} m`],
    [t('treeApproval.review.volume'), `${tree.volumeM3} m³`],
    [t('treeApproval.review.surveyedBy'), tree.surveyedBy],
    [t('treeApproval.review.permit'), tree.permitId],
    [t('treeApproval.review.quotaLeft'), `${tree.quotaLeftM3} m³`],
  ];

  function handleReject() {
    if (!reason.trim()) {
      setReasonError(t('validation.required'));
      return;
    }
    onReject(reason);
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={`${t('treeApproval.review.title')} · ${tree.treeCode}`}
      closeLabel={t('common.close')}
      footerStart={
        <>
          <Button variant="secondary" onClick={onPrev} disabled={!hasPrev}>
            {'< '}
            {t('common.prev')}
          </Button>
          <Button variant="secondary" onClick={onNext} disabled={!hasNext}>
            {t('common.next')}
            {' >'}
          </Button>
        </>
      }
      footer={
        canDecide ? (
          <>
            <Button variant="danger" onClick={handleReject}>
              {t('common.reject')}
            </Button>
            <Button onClick={onApprove} disabled={!allPassed}>
              {t('common.approve')}
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
        )
      }
    >
      <div className={styles.stack}>
        {error && <Callout tone="crit">{t(error)}</Callout>}

        <dl className={styles.details}>
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
          <div>
            <dt>{t('treeApproval.review.currentStatus')}</dt>
            <dd>
              <Badge tone={treeTone(tree)}>{t(treeStatusKey(tree))}</Badge>
            </dd>
          </div>
        </dl>

        {tree.isProtected && (
          <Callout tone="crit">
            <strong>{t('treeApproval.review.protectedTitle')}</strong>
            <br />
            {t('treeApproval.review.protectedText', { species: tree.species })}
            <br />
            {t('treeApproval.review.protectedHint')}
          </Callout>
        )}

        <h4 className={styles.heading}>{t('treeApproval.review.checksTitle')}</h4>
        <ul className={styles.checks}>
          {checks.map((check) => (
            <li key={check.key} className={check.passed ? styles.pass : styles.fail}>
              {check.passed ? '✓ ' : '✗ '}
              {t(`treeApproval.review.check.${check.key}`, check.values ?? {})}
            </li>
          ))}
        </ul>

        {canDecide && (
          <>
            <TextField
              label={t('treeApproval.review.reason')}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setReasonError('');
              }}
              error={reasonError}
            />
            {!allPassed && (
              <p className={styles.hint}>{t('treeApproval.review.approveDisabled')}</p>
            )}
          </>
        )}
      </div>
    </Dialog>
  );
}