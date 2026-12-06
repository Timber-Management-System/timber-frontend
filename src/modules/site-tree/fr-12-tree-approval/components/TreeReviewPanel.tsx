'use client';

import { useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { getApprovalChecks } from '../api/trees';
import type { Tree } from '../types/tree';

import { treeStatusKey, treeTone } from './status';
import styles from './TreeReviewPanel.module.css';

interface TreeReviewPanelProps {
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

export function TreeReviewPanel({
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
}: TreeReviewPanelProps) {
  const t = useT();
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');

  const checks = getApprovalChecks(tree);
  const allPassed = checks.every((c) => c.passed);

  const rows: [string, string][] = [
    [t('treeApprovalPage.review.species'), tree.species],
    [t('treeApprovalPage.review.siteLot'), `${tree.lot} (${tree.site})`],
    [t('treeApprovalPage.review.gps'), tree.gps],
    [t('treeApprovalPage.review.girthHeight'), `${tree.girthCm} cm / ${tree.heightM} m`],
    [t('treeApprovalPage.review.volume'), `${tree.volumeM3} m³`],
    [t('treeApprovalPage.review.surveyedBy'), tree.surveyedBy],
    [t('treeApprovalPage.review.permit'), tree.permitId],
    [t('treeApprovalPage.review.quotaLeft'), `${tree.quotaLeftM3} m³`],
  ];

  function handleReject() {
    if (!reason.trim()) {
      setReasonError(t('validation.required'));
      return;
    }
    onReject(reason);
  }

  return (
    <div className={styles.overlay}>
      <aside
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tree-review-title"
      >
        <header className={styles.header}>
          <div>
            <h3 id="tree-review-title" className={styles.title}>
              {t('treeApprovalPage.review.title')}
            </h3>
            <p className={styles.code}>{tree.treeCode}</p>
          </div>
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label={t('common.close')}
          >
            ✕
          </button>
        </header>

        <div className={styles.body}>
          {error && <Callout tone="crit">{t(error)}</Callout>}

          <div className={styles.top}>
            <dl className={styles.details}>
              {rows.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <div>
                <dt>{t('treeApprovalPage.review.currentStatus')}</dt>
                <dd>
                  <Badge tone={treeTone(tree)}>{t(treeStatusKey(tree))}</Badge>
                </dd>
              </div>
            </dl>
            <div className={styles.photo}>{t('treeApprovalPage.review.photo')}</div>
          </div>

          {tree.isProtected && (
            <Callout tone="crit">
              <strong>{t('treeApprovalPage.review.protectedTitle')}</strong>
              <br />
              {t('treeApprovalPage.review.protectedText', { species: tree.species })}
              <br />
              {t('treeApprovalPage.review.protectedHint')}
            </Callout>
          )}

          <h4 className={styles.heading}>{t('treeApprovalPage.review.checksTitle')}</h4>
          <ul className={styles.checks}>
            {checks.map((check) => (
              <li key={check.key} className={check.passed ? styles.pass : styles.fail}>
                {check.passed ? '✓ ' : '✗ '}
                {t(`treeApprovalPage.review.check.${check.key}`, check.values ?? {})}
              </li>
            ))}
          </ul>

          {canDecide && (
            <div>
              <label className={styles.label} htmlFor="tree-review-reason">
                {t('treeApprovalPage.review.reason')}
              </label>
              <textarea
                id="tree-review-reason"
                className={styles.textarea}
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value);
                  setReasonError('');
                }}
              />
              {reasonError && <p className={styles.fieldError}>{reasonError}</p>}
              {!allPassed && (
                <p className={styles.hint}>{t('treeApprovalPage.review.approveDisabled')}</p>
              )}
            </div>
          )}
        </div>

        <footer className={styles.footer}>
          <div className={styles.nav}>
            <Button size="sm" variant="secondary" onClick={onPrev} disabled={!hasPrev}>
              {'< '}
              {t('common.prev')}
            </Button>
            <Button size="sm" variant="secondary" onClick={onNext} disabled={!hasNext}>
              {t('common.next')}
              {' >'}
            </Button>
          </div>
          <div className={styles.decide}>
            {canDecide ? (
              <>
                <Button size="sm" variant="danger" onClick={handleReject}>
                  {t('common.reject')}
                </Button>
                <Button size="sm" onClick={onApprove} disabled={!allPassed}>
                  {t('common.approve')}
                </Button>
              </>
            ) : (
              <Button size="sm" variant="secondary" onClick={onClose}>
                {t('common.close')}
              </Button>
            )}
          </div>
        </footer>
      </aside>
    </div>
  );
}