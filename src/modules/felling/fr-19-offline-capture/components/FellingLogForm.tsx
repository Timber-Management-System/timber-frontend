'use client';

import { useState, type FormEvent } from 'react';

import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { fieldCaptureActions } from '../hooks/useFieldCapture';
import { useGeolocation } from '../hooks/useGeolocation';
import { validateFellingLog } from '../schemas/capture.schema';
import type { FellingLogFormValues, ReferenceData } from '../types/offline-capture.types';
import { makeEntry } from '../utils/entry';
import { huberVolumeM3, toNumber } from '../utils/volume';

import styles from './FieldCapture.module.css';
import {
  focusFirstError,
  FormActions,
  GpsField,
  PhotoField,
  QuotaCheck,
  SiteSelect,
  SpeciesSelect,
  useErrorText,
  VolumeField,
} from './FormParts';

const EMPTY: FellingLogFormValues = { siteId: '', logId: '', treeId: '', speciesCode: '', lengthM: '', midGirthCm: '' };

type Errors = ReturnType<typeof validateFellingLog>;

/**
 * Felling log (offline): one log cut from a surveyed tree. The log ID comes from the physical tag, so the
 * same log can be entered twice; the server then flags a conflict instead of overwriting (S-04.8).
 */
export function FellingLogForm({
  reference,
  onSaved,
  onError,
}: {
  reference: ReferenceData;
  onSaved: (ref: string) => void;
  onError: (code: string) => void;
}) {
  const t = useT();
  const errorText = useErrorText();
  const { user } = useSession();
  const gps = useGeolocation();
  const [values, setValues] = useState<FellingLogFormValues>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);

  const site = reference.sites.find((s) => s.id === values.siteId);
  const volume = huberVolumeM3(toNumber(values.midGirthCm), toNumber(values.lengthM));

  const update = (field: keyof FellingLogFormValues) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field])
      setErrors((e) => {
        const next = { ...e };
        delete next[field];
        return next;
      });
  };

  async function save(addNext: boolean) {
    const found = validateFellingLog(values, reference.species);
    setErrors(found);
    if (Object.keys(found).length || !site || volume === null) {
      focusFirstError(Object.keys(found));
      return;
    }
    setSaving(true);
    try {
      const recordId = values.logId.trim().toUpperCase();
      const entry = makeEntry(
        {
          kind: 'FELLING_LOG',
          recordId,
          siteId: site.id,
          siteLabel: site.label,
          permitRef: site.permitRef,
          savedBy: user?.fullName ?? '',
          data: {
            treeId: values.treeId.trim().toUpperCase(),
            speciesCode: values.speciesCode,
            lengthM: toNumber(values.lengthM),
            midGirthCm: toNumber(values.midGirthCm),
            volumeM3: volume,
            gps: gps.fix,
          },
        },
        photo,
      );
      await fieldCaptureActions.saveEntry(entry, photo);
      onSaved(recordId);
      // "Save & add next": the next log usually comes from the same tree.
      setValues(
        addNext
          ? { ...EMPTY, siteId: values.siteId, treeId: values.treeId, speciesCode: values.speciesCode }
          : { ...EMPTY, siteId: values.siteId },
      );
      setPhoto(null);
      document.getElementById('fr19-logId')?.focus();
    } catch (error) {
      onError(error instanceof Error && error.message.startsWith('STORAGE_') ? error.message : 'STORAGE_FAILED');
    } finally {
      setSaving(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save(false);
  }

  function clear() {
    setValues(EMPTY);
    setErrors({});
    setPhoto(null);
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate>
      <div className={styles.formGrid}>
        <SiteSelect
          sites={reference.sites}
          value={values.siteId}
          onChange={update('siteId')}
          error={errorText(errors.siteId)}
        />
        <TextField
          id="fr19-logId"
          label={t('offlineCapture.field.logId')}
          placeholder={t('offlineCapture.field.example', { value: 'LG-0236' })}
          hint={t('offlineCapture.field.logIdHint')}
          autoCapitalize="characters"
          value={values.logId}
          onChange={(e) => update('logId')(e.target.value)}
          error={errorText(errors.logId)}
          required
        />
        <TextField
          id="fr19-treeId"
          label={t('offlineCapture.field.treeId')}
          placeholder={t('offlineCapture.field.example', { value: 'TRE-0412' })}
          hint={t('offlineCapture.field.treeIdHint')}
          autoCapitalize="characters"
          value={values.treeId}
          onChange={(e) => update('treeId')(e.target.value)}
          error={errorText(errors.treeId)}
          required
        />
        <SpeciesSelect
          species={reference.species}
          value={values.speciesCode}
          onChange={update('speciesCode')}
          error={errorText(errors.speciesCode)}
          hideProtected
        />
        <TextField
          id="fr19-lengthM"
          label={t('offlineCapture.field.length')}
          placeholder={t('offlineCapture.field.example', { value: 4.2 })}
          inputMode="decimal"
          value={values.lengthM}
          onChange={(e) => update('lengthM')(e.target.value)}
          error={errorText(errors.lengthM)}
          required
        />
        <TextField
          id="fr19-midGirthCm"
          label={t('offlineCapture.field.midGirth')}
          placeholder={t('offlineCapture.field.example', { value: 142 })}
          inputMode="decimal"
          value={values.midGirthCm}
          onChange={(e) => update('midGirthCm')(e.target.value)}
          error={errorText(errors.midGirthCm)}
          required
        />
        <VolumeField volume={volume} />
      </div>

      <GpsField fix={gps.fix} status={gps.status} onRecapture={gps.recapture} />
      <PhotoField
        photo={photo}
        onChange={setPhoto}
        altText={t('offlineCapture.photo.alt', { ref: values.logId || t('offlineCapture.kinds.FELLING_LOG') })}
      />
      {site && <QuotaCheck permitRef={site.permitRef} volume={volume} warnOver />}

      <FormActions saving={saving} onSaveNext={() => void save(true)} onClear={clear} />
    </form>
  );
}
