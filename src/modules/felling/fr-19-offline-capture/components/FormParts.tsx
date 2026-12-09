'use client';

/** Pieces shared by the three capture forms (S-03.4 / S-04.1 layout). */
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import { isWaiting, useFieldCapture } from '../hooks/useFieldCapture';
import type { GpsStatus } from '../hooks/useGeolocation';
import type { ErrorText } from '../schemas/capture.schema';
import type { CaptureSite, CaptureSpecies, GpsFix } from '../types/offline-capture.types';
import { compressPhoto, PhotoError } from '../utils/photo';

import styles from './FieldCapture.module.css';
import { formatDateTime, formatLatLng, speciesName } from './parts';

/** Turns a schema error into text. */
export function useErrorText() {
  const t = useT();
  return (error?: ErrorText) => (error ? t(error.key, error.params) : undefined);
}

/** Moves focus to the first field with an error (ids are `fr19-<field>`). */
export function focusFirstError(fields: string[]) {
  const first = fields[0];
  if (first) document.getElementById(`fr19-${first}`)?.focus();
}

export function SiteSelect({
  sites,
  value,
  onChange,
  error,
}: {
  sites: CaptureSite[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const t = useT();
  return (
    <SelectField
      id="fr19-siteId"
      label={t('offlineCapture.field.site')}
      placeholder={t('offlineCapture.field.selectSite')}
      options={sites.map((s) => ({ value: s.id, label: s.label }))}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
      required
    />
  );
}

export function SpeciesSelect({
  species,
  value,
  onChange,
  error,
  hideProtected = false,
}: {
  species: CaptureSpecies[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Felling: protected species are not offered at all (BR-02). */
  hideProtected?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const picked = species.find((s) => s.code === value);
  const options = species
    .filter((s) => !hideProtected || !s.protectedSpecies)
    .map((s) => ({
      value: s.code,
      label: s.protectedSpecies
        ? `${speciesName(s, s.code, locale)} ${t('offlineCapture.field.protectedSuffix')}`
        : speciesName(s, s.code, locale),
    }));
  return (
    <SelectField
      id="fr19-speciesCode"
      label={t('offlineCapture.field.species')}
      placeholder={t('offlineCapture.field.selectSpecies')}
      options={options}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      error={error}
      hint={picked?.protectedSpecies && !error ? t('offlineCapture.field.protectedHint') : undefined}
      required
    />
  );
}

/** Read-only volume box: "-- m³" until girth and height/length are filled in. */
export function VolumeField({ volume }: { volume: number | null }) {
  const t = useT();
  return (
    <div className={styles.volume}>
      <span className={styles.volumeLabel}>{t('offlineCapture.field.volume')}</span>
      <div className={styles.volumeBox} aria-live="polite">
        <strong>{volume === null ? '--' : volume.toFixed(3)} m³</strong>
        <span>{t('offlineCapture.field.volumeHint')}</span>
      </div>
    </div>
  );
}

export function GpsField({
  fix,
  status,
  onRecapture,
  error,
}: {
  fix: GpsFix | null;
  status: GpsStatus;
  onRecapture: () => void;
  error?: string;
}) {
  const t = useT();
  let text: string;
  if (status === 'locating') text = t('offlineCapture.gps.locating');
  else if (status === 'denied') text = t('offlineCapture.gps.denied');
  else if (status === 'unavailable' || !fix) text = t('offlineCapture.gps.unavailable');
  else text = t('offlineCapture.gps.fix', { ...formatLatLng(fix.lat, fix.lng), accuracy: fix.accuracyM });

  return (
    <div className={[styles.gps, error && styles.gpsInvalid].filter(Boolean).join(' ')}>
      <div>
        <strong className={styles.gpsTitle}>
          <Icon name="mapPin" size={16} /> {t('offlineCapture.gps.title')}
        </strong>
        <p className={styles.gpsText} aria-live="polite">
          {text}
        </p>
        {error && (
          <p className={styles.fieldError} role="alert">
            {error}
          </p>
        )}
      </div>
      <Button
        id="fr19-gps"
        variant="secondary"
        size="sm"
        onClick={onRecapture}
        loading={status === 'locating'}
        leftIcon={<Icon name="refresh" size={16} />}
      >
        {t('offlineCapture.gps.recapture')}
      </Button>
    </div>
  );
}

/** "Take photo": opens the camera on a phone, a file picker on a computer. Shrinks the photo on the device. */
export function PhotoField({
  photo,
  onChange,
  altText,
}: {
  photo: Blob | null;
  onChange: (photo: Blob | null) => void;
  altText: string;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const url = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);

  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(undefined);
    try {
      onChange(await compressPhoto(file));
    } catch (err) {
      setError(t(`offlineCapture.photo.errors.${err instanceof PhotoError ? err.code : 'UNREADABLE'}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.photo}>
      <div className={styles.photoBox}>
        {/* A local preview from the device (blob: URL), so next/image is not used here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {url ? <img src={url} alt={altText} /> : <span>{t('offlineCapture.photo.none')}</span>}
      </div>
      <div className={styles.photoActions}>
        <input
          ref={input}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={onPick}
        />
        <Button
          variant="secondary"
          size="sm"
          loading={busy}
          leftIcon={<Icon name="smartphone" size={16} />}
          onClick={() => input.current?.click()}
        >
          {photo ? t('offlineCapture.photo.retake') : t('offlineCapture.photo.take')}
        </Button>
        {photo && (
          <Button variant="ghost" size="sm" onClick={() => onChange(null)}>
            {t('offlineCapture.photo.remove')}
          </Button>
        )}
        {error && (
          <p className={styles.fieldError} role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * "Quota check (offline)": the permit quota from the last sync, minus felling logs still waiting on this
 * device. Only a warning: the server re-checks it (BR-01) and holds the entry if needed.
 */
export function QuotaCheck({
  permitRef,
  volume,
  warnOver,
}: {
  permitRef: string;
  volume: number | null;
  warnOver: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  const { reference, entries } = useFieldCapture();
  const cached = reference?.quotas.find((q) => q.permitRef === permitRef);

  if (!cached || !reference) {
    return (
      <div className={styles.quota}>
        <strong>{t('offlineCapture.quota.title')}</strong> {t('offlineCapture.quota.noData', { permit: permitRef })}
      </div>
    );
  }

  const waitingOnDevice = entries
    .filter((e) => e.kind === 'FELLING_LOG' && e.permitRef === permitRef && isWaiting(e))
    .reduce((sum, e) => sum + (e.kind === 'FELLING_LOG' ? e.data.volumeM3 : 0), 0);
  const left = Math.max(0, Math.round((cached.quotaLeftM3 - waitingOnDevice) * 1000) / 1000);
  const over = warnOver && volume !== null && volume > left;

  return (
    <div
      className={[styles.quota, over && styles.quotaOver].filter(Boolean).join(' ')}
      role={over ? 'alert' : undefined}
    >
      <strong>{t('offlineCapture.quota.title')}</strong>{' '}
      {t('offlineCapture.quota.text', {
        left,
        permit: permitRef,
        time: formatDateTime(reference.fetchedAt, locale),
      })}
      {over && <p className={styles.quotaWarn}>{t('offlineCapture.quota.over', { volume: volume.toFixed(3) })}</p>}
    </div>
  );
}

export function FormActions({
  saving,
  onSaveNext,
  onClear,
}: {
  saving: boolean;
  onSaveNext: () => void;
  onClear: () => void;
}) {
  const t = useT();
  return (
    <div className={styles.formActions}>
      <Button type="submit" size="lg" loading={saving}>
        {t('offlineCapture.capture.saveOnDevice')}
      </Button>
      <Button variant="secondary" size="lg" onClick={onSaveNext} disabled={saving}>
        {t('offlineCapture.capture.saveAndNext')}
      </Button>
      <Button variant="secondary" size="lg" onClick={onClear} disabled={saving} className={styles.clearButton}>
        {t('offlineCapture.capture.clear')}
      </Button>
    </div>
  );
}
