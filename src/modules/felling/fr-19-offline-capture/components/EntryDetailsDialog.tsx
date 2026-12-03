'use client';

import { useEffect, useState } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Dialog } from '@/shared/components/ui/Dialog';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { fieldCaptureActions, needsReview, useFieldCapture } from '../hooks/useFieldCapture';
import type { OfflineEntry } from '../types/offline-capture.types';

import styles from './FieldCapture.module.css';
import { entryTitle, formatDateTime, formatLatLng, speciesName, StatusBadge, ViewLink } from './parts';

/** "View": every value of one entry on this device, read-only, with its photo and sync status. */
export function EntryDetailsDialog({ entry, onClose }: { entry: OfflineEntry; onClose: () => void }) {
  const t = useT();
  const locale = useLocale();
  const { reference } = useFieldCapture();
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!entry.hasPhoto) return;
    let url: string | null = null;
    let active = true;
    void fieldCaptureActions.photo(entry.id).then((blob) => {
      if (!active || !blob) return;
      url = URL.createObjectURL(blob);
      setPhotoUrl(url);
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [entry.id, entry.hasPhoto]);

  const species = (code: string) =>
    speciesName(
      reference?.species.find((s) => s.code === code),
      code,
      locale,
    );

  const rows: Array<[string, string]> = [
    [t('offlineCapture.field.type'), t(`offlineCapture.kinds.${entry.kind}`)],
    [t('offlineCapture.field.recordId'), entry.recordId],
    [t('offlineCapture.field.site'), entry.siteLabel],
    [t('offlineCapture.field.permit'), entry.permitRef],
  ];
  if (entry.kind === 'TREE_SURVEY') {
    const { lat, lng } = formatLatLng(entry.data.gps.lat, entry.data.gps.lng);
    rows.push(
      [t('offlineCapture.field.species'), species(entry.data.speciesCode)],
      [t('offlineCapture.field.girth'), String(entry.data.girthCm)],
      [t('offlineCapture.field.height'), String(entry.data.heightM)],
      [t('offlineCapture.field.volume'), `${entry.data.volumeM3.toFixed(3)} m³`],
      [t('offlineCapture.field.gps'), t('offlineCapture.gps.fix', { lat, lng, accuracy: entry.data.gps.accuracyM })],
    );
  } else if (entry.kind === 'FELLING_LOG') {
    rows.push(
      [t('offlineCapture.field.treeId'), entry.data.treeId],
      [t('offlineCapture.field.species'), species(entry.data.speciesCode)],
      [t('offlineCapture.field.length'), String(entry.data.lengthM)],
      [t('offlineCapture.field.midGirth'), String(entry.data.midGirthCm)],
      [t('offlineCapture.field.volume'), `${entry.data.volumeM3.toFixed(3)} m³`],
    );
    if (entry.data.gps) {
      const { lat, lng } = formatLatLng(entry.data.gps.lat, entry.data.gps.lng);
      rows.push([
        t('offlineCapture.field.gps'),
        t('offlineCapture.gps.fix', { lat, lng, accuracy: entry.data.gps.accuracyM }),
      ]);
    }
  } else {
    rows.push(
      [t('offlineCapture.field.tagCode'), entry.data.tagCode],
      [t('offlineCapture.field.treeId'), entry.data.treeId],
    );
  }
  rows.push(
    [t('offlineCapture.field.saved'), formatDateTime(entry.savedAt, locale)],
    [t('offlineCapture.field.savedBy'), entry.savedBy || '—'],
    [t('offlineCapture.field.attempts'), String(entry.attempts)],
  );
  if (entry.lastErrorCode)
    rows.push([t('offlineCapture.field.lastError'), t(`offlineCapture.errors.${entry.lastErrorCode}`)]);
  if (entry.syncedAt) rows.push([t('offlineCapture.field.syncedAt'), formatDateTime(entry.syncedAt, locale)]);

  return (
    <Dialog
      open
      onClose={onClose}
      eyebrow={t('offlineCapture.breadcrumb')}
      title={entryTitle(t, entry)}
      closeLabel={t('common.close')}
      footer={
        <>
          {needsReview(entry) && (
            <ViewLink view="review" className={styles.dialogLink} onClick={onClose}>
              {t('offlineCapture.queue.openReview')}
            </ViewLink>
          )}
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
        </>
      }
    >
      <div className={styles.detailStatus}>
        <span>{t('offlineCapture.field.status')}</span>
        <StatusBadge status={entry.status} />
      </div>
      <dl className={styles.details}>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {photoUrl && (
        // A local photo from the device (blob: URL), so next/image is not used here.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className={styles.detailPhoto}
          src={photoUrl}
          alt={t('offlineCapture.photo.alt', { ref: entry.recordId })}
        />
      )}
    </Dialog>
  );
}
