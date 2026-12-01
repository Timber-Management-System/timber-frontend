'use client';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { formatDate, formatTime } from '@/shared/lib/format';
import { useLocale } from '@/web-requirements/wr-08-multi-language';

import { useFr22T } from '../i18n/messages';
import type { TripCheckpoint, TripStatus } from '../types/reconciliation.types';

import styles from './ReconciliationPage.module.css';

interface CheckpointStepperProps {
  checkpoints: TripCheckpoint[];
  tripStatus: TripStatus;
  variant?: 'compact' | 'timeline';
  canEdit?: boolean;
  onLogCheckpoint?: (checkpoint: TripCheckpoint) => void;
  onConfirmArrival?: () => void;
}

function shortLabelKey(cp: TripCheckpoint): string {
  switch (cp.kind) {
    case 'ORIGIN':
      return 'fr22.cp.origin';
    case 'CHECKPOINT_1':
      return 'fr22.cp.cp1';
    case 'CHECKPOINT_2':
      return 'fr22.cp.cp2';
    case 'DESTINATION':
      return 'fr22.cp.sawmill';
  }
}

export function CheckpointStepper({
  checkpoints,
  tripStatus,
  variant = 'compact',
  canEdit = false,
  onLogCheckpoint,
  onConfirmArrival,
}: CheckpointStepperProps) {
  const t = useFr22T();
  const locale = useLocale();

  if (variant === 'compact') {
    const activeCp = checkpoints.find((c) => c.status === 'ACTIVE');
    const summaryText =
      tripStatus === 'RECONCILED_MATCHED'
        ? t('fr22.cp.completed')
        : activeCp
          ? t(shortLabelKey(activeCp))
          : t('fr22.cp.sawmill');

    return (
      <div className={styles.cpCompact}>
        <ol className={styles.cpNodes} aria-label={t('fr22.table.checkpoints')}>
          {checkpoints.map((cp) => (
            <li key={cp.id} className={styles.cpNodeItem}>
              <span
                className={[
                  styles.cpDot,
                  cp.status === 'PASSED' && styles.cpDotPassed,
                  cp.status === 'ACTIVE' && styles.cpDotActive,
                  cp.status === 'PENDING' && styles.cpDotPending,
                ]
                  .filter(Boolean)
                  .join(' ')}
                title={`${cp.name} (${cp.status})`}
              >
                {cp.status === 'PASSED' ? <Icon name="check" size={12} strokeWidth={2.4} /> : cp.stepNumber}
              </span>
            </li>
          ))}
        </ol>
        <span className={styles.cpLabel}>{summaryText}</span>
      </div>
    );
  }

  return (
    <ol className={styles.timeline}>
      {checkpoints.map((cp) => {
        const isDestination = cp.kind === 'DESTINATION';
        const isActive = cp.status === 'ACTIVE';
        const isPassed = cp.status === 'PASSED';

        return (
          <li
            key={cp.id}
            className={[styles.timelineStep, isPassed && styles.timelinePassed, isActive && styles.timelineActive]
              .filter(Boolean)
              .join(' ')}
          >
            <div className={styles.timelineMarker}>
              <span
                className={[
                  styles.cpDot,
                  styles.cpDotLg,
                  isPassed && styles.cpDotPassed,
                  isActive && styles.cpDotActive,
                  !isPassed && !isActive && styles.cpDotPending,
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {isPassed ? <Icon name="check" size={14} strokeWidth={2.5} /> : cp.stepNumber}
              </span>
            </div>

            <div className={styles.timelineCard}>
              <div className={styles.timelineCardHead}>
                <div>
                  <span className={styles.timelineKind}>{t(shortLabelKey(cp))}</span>
                  <h4 className={styles.timelineTitle}>{cp.name}</h4>
                </div>
                <span
                  className={[styles.timelineState, isPassed && styles.statePassed, isActive && styles.stateActive]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {isPassed
                    ? `${t('fr22.cp.passedAt')} · ${cp.passedAt ? `${formatDate(cp.passedAt, locale)} ${formatTime(cp.passedAt, locale)}` : ''}`
                    : isActive
                      ? t('fr22.cp.activeNow')
                      : t('fr22.cp.pending')}
                </span>
              </div>

              {isPassed && (
                <dl className={styles.timelineMeta}>
                  {cp.officerName && (
                    <div>
                      <dt>{t('fr22.trail.officer')}</dt>
                      <dd>{cp.officerName}</dd>
                    </div>
                  )}
                  {cp.gpsCoords && (
                    <div>
                      <dt>{t('fr22.trail.gps')}</dt>
                      <dd className={styles.mono}>{cp.gpsCoords}</dd>
                    </div>
                  )}
                  {cp.note && (
                    <div className={styles.timelineNote}>
                      <dt>{t('fr22.trail.note')}</dt>
                      <dd>{cp.note}</dd>
                    </div>
                  )}
                </dl>
              )}

              {isActive && canEdit && (
                <div className={styles.timelineAction}>
                  {isDestination
                    ? onConfirmArrival && (
                        <Button size="sm" leftIcon={<Icon name="factory" size={14} />} onClick={onConfirmArrival}>
                          {t('fr22.actions.confirmArrival')}
                        </Button>
                      )
                    : onLogCheckpoint && (
                        <Button
                          size="sm"
                          variant="secondary"
                          leftIcon={<Icon name="mapPin" size={14} />}
                          onClick={() => onLogCheckpoint(cp)}
                        >
                          {t('fr22.actions.logCheckpointPass')}
                        </Button>
                      )}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
