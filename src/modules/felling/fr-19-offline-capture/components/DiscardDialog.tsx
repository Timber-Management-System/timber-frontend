'use client';

import { useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { formatTime } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { fieldCaptureActions } from '../hooks/useFieldCapture';
import type { OfflineEntry } from '../types/offline-capture.types';

import styles from './FieldCapture.module.css';
import { entryTitle } from './parts';

/**
 * Discard entries the server never received (wrong tree, test entry…). Entries already sent are never
 * offered: records on the server are not deleted (BR-09).
 */
export function DiscardDialog({
  entries,
  initial,
  onClose,
  onDone,
}: {
  /** Only entries that can be discarded (Pending or Failed). */
  entries: OfflineEntry[];
  initial: string[];
  onClose: () => void;
  onDone: (count: number) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [selected, setSelected] = useState<string[]>(initial);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const toggle = (id: string, on: boolean) =>
    setSelected((list) => (on ? [...list, id] : list.filter((x) => x !== id)));

  async function confirm() {
    setBusy(true);
    setFailed(false);
    try {
      await fieldCaptureActions.discard(selected);
      onDone(selected.length);
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="sm"
      title={t('offlineCapture.discard.title')}
      description={t('offlineCapture.discard.text')}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={() => void confirm()} loading={busy} disabled={selected.length === 0}>
            {t('offlineCapture.discard.confirm')}
          </Button>
        </>
      }
    >
      {failed && <Callout tone="crit">{t('offlineCapture.errors.STORAGE_FAILED')}</Callout>}
      {entries.length === 0 ? (
        <p className={styles.muted}>{t('offlineCapture.discard.none')}</p>
      ) : (
        <fieldset className={styles.discardList}>
          <legend className={styles.muted}>{t('offlineCapture.discard.pick')}</legend>
          {entries.map((entry) => (
            <Checkbox
              key={entry.id}
              label={entryTitle(t, entry)}
              description={t('offlineCapture.saved.meta', {
                site: entry.siteLabel,
                time: formatTime(entry.savedAt, locale),
              })}
              checked={selected.includes(entry.id)}
              onChange={(e) => toggle(entry.id, e.target.checked)}
            />
          ))}
        </fieldset>
      )}
    </Dialog>
  );
}
