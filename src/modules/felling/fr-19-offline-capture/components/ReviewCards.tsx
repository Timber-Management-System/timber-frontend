'use client';

import { useState } from 'react';

import { Badge } from '@/shared/components/ui/Badge';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { ConfirmDialog } from '@/shared/components/ui/ConfirmDialog';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useLocale, useT, type Translator } from '@/web-requirements/wr-08-multi-language';

import { fieldCaptureActions } from '../hooks/useFieldCapture';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { ConflictResolution, OfflineEntry } from '../types/offline-capture.types';

import styles from './FieldCapture.module.css';
import { formatDateTime } from './parts';

/** The values that can differ between the device and the server copy, with their units. */
const UNITS: Record<string, string> = { lengthM: 'm', midGirthCm: 'cm' };
const LABELS: Record<string, string> = {
  lengthM: 'offlineCapture.field.lengthM',
  midGirthCm: 'offlineCapture.field.midGirthCm',
  treeId: 'offlineCapture.field.treeIdShort',
  tagCode: 'offlineCapture.field.tagCode',
  girthCm: 'offlineCapture.field.girth',
  heightM: 'offlineCapture.field.height',
};

function deviceValues(entry: OfflineEntry): Record<string, string | number> {
  switch (entry.kind) {
    case 'FELLING_LOG':
      return { lengthM: entry.data.lengthM, midGirthCm: entry.data.midGirthCm, treeId: entry.data.treeId };
    case 'LOG_TAG':
      return { tagCode: entry.data.tagCode, treeId: entry.data.treeId };
    case 'TREE_SURVEY':
      return { girthCm: entry.data.girthCm, heightM: entry.data.heightM };
  }
}

function ValueBox({
  t,
  title,
  values,
  savedAt,
  locale,
}: {
  t: Translator;
  title: string;
  values: Record<string, string | number>;
  savedAt: string;
  locale: string;
}) {
  return (
    <div className={styles.valueBox}>
      <strong>{title}</strong>
      <dl>
        {Object.entries(values).map(([key, value]) => (
          <div key={key}>
            <dt>{t(LABELS[key] ?? key)}</dt>
            <dd>{UNITS[key] ? `${value} ${UNITS[key]}` : value}</dd>
          </div>
        ))}
      </dl>
      <small>{t('offlineCapture.review.savedOn', { time: formatDateTime(savedAt, locale) })}</small>
    </div>
  );
}

/** Explains why the buttons are off, or shows the last error. */
function useDecisionState() {
  const online = useOnlineStatus();
  const canDecide = usePermission('trees-felling', 'U');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(false);
    try {
      await action();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return { online, canDecide, busy, error, run };
}

/** S-04.8 "Duplicate log": the device copy next to the server copy. Nothing is overwritten until someone decides. */
export function ConflictCard({ entry, onDone }: { entry: OfflineEntry; onDone: (text: string) => void }) {
  const t = useT();
  const locale = useLocale();
  const { online, canDecide, busy, error, run } = useDecisionState();
  const [confirm, setConfirm] = useState<ConflictResolution | null>(null);
  const conflict = entry.conflict;
  if (!conflict) return null;

  const resolve = async (resolution: ConflictResolution) => {
    await fieldCaptureActions.resolve(entry, resolution);
    onDone(
      t(resolution === 'KEEP_DEVICE' ? 'offlineCapture.review.resolvedMine' : 'offlineCapture.review.resolvedServer', {
        ref: entry.recordId,
      }),
    );
  };

  return (
    <article className={styles.reviewCard}>
      <header className={styles.reviewHead}>
        <h3>{t(`offlineCapture.review.conflictTitle.${entry.kind}`, { ref: entry.recordId })}</h3>
        <Badge tone="warn">{t('offlineCapture.status.CONFLICT')}</Badge>
      </header>
      <p className={styles.reviewText}>{t('offlineCapture.review.conflictText')}</p>

      <div className={styles.valueGrid}>
        <ValueBox
          t={t}
          title={t('offlineCapture.review.thisDevice')}
          values={deviceValues(entry)}
          savedAt={entry.savedAt}
          locale={locale}
        />
        <ValueBox
          t={t}
          title={t('offlineCapture.review.server')}
          values={conflict.serverValues}
          savedAt={conflict.serverSavedAt}
          locale={locale}
        />
      </div>

      {error && <Callout tone="crit">{t('offlineCapture.review.actionError')}</Callout>}
      {!canDecide ? (
        <p className={styles.muted}>{t('offlineCapture.review.cannotDecide')}</p>
      ) : (
        <>
          {!online && <p className={styles.muted}>{t('offlineCapture.review.needsOnline')}</p>}
          <div className={styles.reviewActions}>
            <Button onClick={() => setConfirm('KEEP_DEVICE')} disabled={!online || busy}>
              {t('offlineCapture.review.keepMine')}
            </Button>
            <Button variant="secondary" onClick={() => setConfirm('KEEP_SERVER')} disabled={!online || busy}>
              {t('offlineCapture.review.keepServer')}
            </Button>
            {!entry.reviewLater && (
              <Button
                variant="secondary"
                onClick={() => void run(() => fieldCaptureActions.reviewLater(entry))}
                disabled={busy}
              >
                {t('offlineCapture.review.later')}
              </Button>
            )}
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={t(
          confirm === 'KEEP_DEVICE' ? 'offlineCapture.review.keepMineTitle' : 'offlineCapture.review.keepServerTitle',
          { ref: entry.recordId },
        )}
        description={t(
          confirm === 'KEEP_DEVICE' ? 'offlineCapture.review.keepMineText' : 'offlineCapture.review.keepServerText',
        )}
        confirmLabel={t(
          confirm === 'KEEP_DEVICE' ? 'offlineCapture.review.keepMine' : 'offlineCapture.review.keepServer',
        )}
        errorText={t('offlineCapture.review.actionError')}
        onConfirm={() => resolve(confirm ?? 'KEEP_SERVER')}
      />
    </article>
  );
}

/** S-04.8 "Quota": the server re-check (BR-01) held this felling log for the compliance officer. */
export function QuotaCard({
  entry,
  onDone,
  onView,
}: {
  entry: OfflineEntry;
  onDone: (text: string) => void;
  onView: () => void;
}) {
  const t = useT();
  const { online, busy, error, run } = useDecisionState();
  const canNotify = usePermission('trees-felling', 'C');
  const quota = entry.quota;
  if (!quota) return null;

  return (
    <article className={styles.reviewCard}>
      <header className={styles.reviewHead}>
        <h3>
          {t('offlineCapture.kinds.FELLING_LOG')} {entry.recordId}
        </h3>
        <Badge tone="warn">{t('offlineCapture.status.QUOTA_HOLD')}</Badge>
      </header>
      <p className={styles.reviewText}>
        {t('offlineCapture.review.quotaText', { permit: quota.permitRef, left: quota.quotaLeftM3 })}
      </p>

      <div className={styles.valueGrid}>
        <div className={styles.valueBox}>
          <span className={styles.muted}>{t('offlineCapture.review.entryVolume')}</span>
          <strong className={styles.bigValue}>{quota.entryVolumeM3.toFixed(3)} m³</strong>
        </div>
        <div className={styles.valueBox}>
          <span className={styles.muted}>{t('offlineCapture.review.quotaLeft')}</span>
          <strong className={styles.bigValue}>{quota.quotaLeftM3} m³</strong>
        </div>
      </div>

      {error && <Callout tone="crit">{t('offlineCapture.review.actionError')}</Callout>}
      <div className={styles.reviewActions}>
        <Button variant="secondary" onClick={onView}>
          {t('offlineCapture.review.viewDetails')}
        </Button>
        {quota.notifiedAt ? (
          <Badge tone="ok">{t('offlineCapture.review.notified')}</Badge>
        ) : (
          canNotify && (
            <Button
              variant="secondary"
              disabled={!online}
              loading={busy}
              onClick={() =>
                void run(async () => {
                  await fieldCaptureActions.notify(entry);
                  onDone(t('offlineCapture.review.notifiedMsg', { ref: entry.recordId }));
                })
              }
            >
              {t('offlineCapture.review.notify')}
            </Button>
          )
        )}
      </div>
    </article>
  );
}
