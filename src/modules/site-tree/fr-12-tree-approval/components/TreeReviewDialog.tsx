'use client';

/**
 * FR-12 · Review one tree: survey details, where it stands, the approval checks and the decisions
 * so far. Approve / Reject / Re-open open a confirmation on the page (with the reason field).
 * Previous / Next walk through the trees in the current list, so a reviewer can go down the queue.
 */
import type { ReactNode } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { DetailList } from '@/shared/components/ui/DetailList';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { formatDate, formatDateTime } from '@/shared/lib/format';
import { OsmMap } from '@/web-requirements/wr-06-map-view';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { allPassed } from '../schemas/approval-checks';
import type { ApprovalCheck, Tree } from '../types/tree';

import { m3, MAP_TONE, STATUS_TONE } from './status';
import styles from './TreeApproval.module.css';

export function TreeReviewDialog({
  tree,
  checks,
  canDecide,
  position,
  onPrev,
  onNext,
  onApprove,
  onReject,
  onReopen,
  onClose,
  directions,
}: {
  tree: Tree;
  checks: ApprovalCheck[];
  /** The user has the "A" permission. */
  canDecide: boolean;
  /** Where this tree is in the current list, e.g. 3 of 41. */
  position?: { index: number; total: number };
  onPrev?: () => void;
  onNext?: () => void;
  onApprove: () => void;
  onReject: () => void;
  onReopen: () => void;
  onClose: () => void;
  directions?: ReactNode;
}) {
  const t = useT();
  const locale = useLocale();
  const pending = tree.status === 'PENDING';
  const passed = allPassed(checks);
  // Dates in the check text follow the admin's date format.
  const checkValues = (check: ApprovalCheck) =>
    check.values?.date && check.values.date !== '—'
      ? { ...check.values, date: formatDate(String(check.values.date), locale) }
      : (check.values ?? {});

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('treeApprovalPage.review.title')}
      title={tree.treeCode}
      description={t('treeApprovalPage.review.description', { species: tree.species, lot: tree.lot })}
      closeLabel={t('common.close')}
      subheader={
        position && (
          <div className={styles.stepper}>
            <Button
              size="sm"
              variant="ghost"
              leftIcon={<Icon name="chevronLeft" />}
              onClick={onPrev}
              disabled={!onPrev}
            >
              {t('common.prev')}
            </Button>
            <span className={styles.position}>
              {t('treeApprovalPage.review.position', { index: position.index + 1, total: position.total })}
            </span>
            <Button size="sm" variant="ghost" onClick={onNext} disabled={!onNext}>
              {t('common.next')}
              <Icon name="chevronRight" />
            </Button>
          </div>
        )
      }
      footerStart={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t('common.close')}
          </Button>
          {directions}
        </>
      }
      footer={
        canDecide && pending ? (
          <>
            <Button variant="danger" onClick={onReject}>
              {t('common.reject')}
            </Button>
            <Button leftIcon={<Icon name="check" />} onClick={onApprove} disabled={!passed}>
              {t('common.approve')}
            </Button>
          </>
        ) : canDecide && (tree.status === 'APPROVED' || tree.status === 'REJECTED') ? (
          <Button variant="secondary" onClick={onReopen}>
            {t('treeApprovalPage.reopen')}
          </Button>
        ) : undefined
      }
    >
      {tree.isProtected && (
        <Callout tone="crit">
          <strong>{t('treeApprovalPage.review.protectedTitle')}</strong>{' '}
          {t('treeApprovalPage.review.protectedText', { species: tree.species })}
        </Callout>
      )}
      {tree.isRestricted && !tree.isProtected && (
        <Callout tone="warn">{t('treeApprovalPage.review.restrictedText', { species: tree.species })}</Callout>
      )}

      <FormSection number="01" title={t('treeApprovalPage.review.checksTitle')} columns={1}>
        <FullWidth>
          <ul className={styles.checks}>
            {checks.map((check) => (
              <li key={check.key} className={check.passed ? styles.pass : styles.fail}>
                <Icon name={check.passed ? 'check' : 'warning'} size={16} className={styles.checkIcon} />
                <span>
                  {t(`treeApprovalPage.check.${check.key}`, checkValues(check))}
                  {check.rule && <span className={styles.rule}>{check.rule}</span>}
                </span>
              </li>
            ))}
          </ul>
          {pending && canDecide && !passed && (
            <p className={styles.hint}>{t('treeApprovalPage.review.approveDisabled')}</p>
          )}
          {pending && !canDecide && <p className={styles.hint}>{t('treeApprovalPage.readOnly')}</p>}
        </FullWidth>
      </FormSection>

      <FormSection number="02" title={t('treeApprovalPage.review.surveyTitle')} columns={1}>
        <DetailList
          columns={2}
          items={[
            {
              label: t('treeApprovalPage.col.status'),
              value: <Badge tone={STATUS_TONE[tree.status]}>{t(`treeApprovalPage.status.${tree.status}`)}</Badge>,
            },
            { label: t('treeApprovalPage.col.species'), value: tree.species },
            { label: t('treeApprovalPage.col.lot'), value: tree.lot },
            {
              label: t('treeApprovalPage.col.permit'),
              value: <span className={styles.mono}>{tree.permitId || '—'}</span>,
            },
            { label: t('treeApprovalPage.review.girth'), value: `${tree.girthCm} cm` },
            { label: t('treeApprovalPage.review.height'), value: `${tree.heightM} m` },
            { label: t('treeApprovalPage.col.volume'), value: m3(tree.volumeM3) },
            { label: t('treeApprovalPage.review.quotaLeft'), value: tree.permit ? m3(tree.quotaLeftM3) : '—' },
            {
              label: t('treeApprovalPage.col.surveyedBy'),
              value: `${tree.surveyedBy} · ${formatDate(tree.surveyedAt, locale)}`,
            },
            { label: t('treeApprovalPage.review.photo'), value: tree.photo || '—' },
            { label: t('treeApprovalPage.review.notes'), value: tree.notes || '—' },
          ]}
        />
        <FullWidth>
          <OsmMap
            markers={[
              {
                id: tree.id,
                latitude: tree.latitude,
                longitude: tree.longitude,
                label: `${tree.treeCode} · ${tree.species}`,
                tone: MAP_TONE[tree.status],
              },
            ]}
            selectedId={tree.id}
            ariaLabel={t('treeApprovalPage.review.map', { ref: tree.treeCode })}
            height={200}
          />
        </FullWidth>
      </FormSection>

      <FormSection number="03" title={t('treeApprovalPage.review.historyTitle')} columns={1}>
        <FullWidth>
          {tree.history.length === 0 ? (
            <p className={styles.muted}>{t('treeApprovalPage.review.noHistory')}</p>
          ) : (
            <ol className={styles.history}>
              {[...tree.history].reverse().map((event, i) => (
                <li key={`${event.at}-${i}`}>
                  <span className={styles.historyWhat}>
                    {t(`treeApprovalPage.action.${event.action}`, { name: event.by })}
                    {event.note && <span className={styles.historyNote}>{event.note}</span>}
                  </span>
                  <time dateTime={event.at} className={styles.historyWhen}>
                    {formatDateTime(event.at, locale)}
                  </time>
                </li>
              ))}
            </ol>
          )}
        </FullWidth>
      </FormSection>
    </Dialog>
  );
}
