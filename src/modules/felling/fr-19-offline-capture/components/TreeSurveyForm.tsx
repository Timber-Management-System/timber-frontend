'use client';

import { useState, useSyncExternalStore, type FormEvent } from 'react';

import { TextField } from '@/shared/components/ui/TextField';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { nextTreeTempId, peekTreeTempId } from '../api/device-store';
import { fieldCaptureActions } from '../hooks/useFieldCapture';
import { useGeolocation } from '../hooks/useGeolocation';
import { LIMITS, validateTreeSurvey } from '../schemas/capture.schema';
import type { ReferenceData, TreeSurveyFormValues } from '../types/offline-capture.types';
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

const EMPTY: TreeSurveyFormValues = { siteId: '', speciesCode: '', girthCm: '', heightM: '' };
const noSubscribe = () => () => {};

type Errors = ReturnType<typeof validateTreeSurvey>;

/** S-03.4 Tree survey (offline): one standing tree, with GPS and an optional photo. */
export function TreeSurveyForm({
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
  const [values, setValues] = useState<TreeSurveyFormValues>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  // The next device ID lives in localStorage: read on the device only, so the server render matches.
  const nextId = useSyncExternalStore(noSubscribe, peekTreeTempId, () => 'TMP-····');

  const site = reference.sites.find((s) => s.id === values.siteId);
  const volume = huberVolumeM3(toNumber(values.girthCm), toNumber(values.heightM));

  const update = (field: keyof TreeSurveyFormValues) => (value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field])
      setErrors((e) => {
        const next = { ...e };
        delete next[field];
        return next;
      });
  };

  async function save(addNext: boolean) {
    const found = validateTreeSurvey(values, gps.fix);
    setErrors(found);
    if (Object.keys(found).length || !site || !gps.fix || volume === null) {
      focusFirstError(Object.keys(found));
      return;
    }
    setSaving(true);
    try {
      const recordId = nextTreeTempId();
      const entry = makeEntry(
        {
          kind: 'TREE_SURVEY',
          recordId,
          siteId: site.id,
          siteLabel: site.label,
          permitRef: site.permitRef,
          savedBy: user?.fullName ?? '',
          data: {
            speciesCode: values.speciesCode,
            girthCm: toNumber(values.girthCm),
            heightM: toNumber(values.heightM),
            volumeM3: volume,
            gps: gps.fix,
          },
        },
        photo,
      );
      await fieldCaptureActions.saveEntry(entry, photo);
      onSaved(recordId);
      // "Save & add next" keeps the site and species: the next tree is usually beside this one.
      setValues(
        addNext
          ? { ...EMPTY, siteId: values.siteId, speciesCode: values.speciesCode }
          : { ...EMPTY, siteId: values.siteId },
      );
      setPhoto(null);
      gps.recapture();
      document.getElementById(addNext ? 'fr19-girthCm' : 'fr19-speciesCode')?.focus();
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
          label={t('offlineCapture.field.treeIdDevice')}
          value={nextId}
          readOnly
          hint={t('offlineCapture.field.treeIdDeviceHint')}
        />
        <SpeciesSelect
          species={reference.species}
          value={values.speciesCode}
          onChange={update('speciesCode')}
          error={errorText(errors.speciesCode)}
        />
        <TextField
          id="fr19-girthCm"
          label={t('offlineCapture.field.girth')}
          placeholder={t('offlineCapture.field.example', { value: 142 })}
          inputMode="decimal"
          min={LIMITS.girthCm.min}
          max={LIMITS.girthCm.max}
          value={values.girthCm}
          onChange={(e) => update('girthCm')(e.target.value)}
          error={errorText(errors.girthCm)}
          required
        />
        <TextField
          id="fr19-heightM"
          label={t('offlineCapture.field.height')}
          placeholder={t('offlineCapture.field.example', { value: 18 })}
          inputMode="decimal"
          value={values.heightM}
          onChange={(e) => update('heightM')(e.target.value)}
          error={errorText(errors.heightM)}
          required
        />
        <VolumeField volume={volume} />
      </div>

      <GpsField fix={gps.fix} status={gps.status} onRecapture={gps.recapture} error={errorText(errors.gps)} />
      <PhotoField photo={photo} onChange={setPhoto} altText={t('offlineCapture.photo.alt', { ref: nextId })} />
      {site && <QuotaCheck permitRef={site.permitRef} volume={volume} warnOver={false} />}

      <FormActions saving={saving} onSaveNext={() => void save(true)} onClear={clear} />
    </form>
  );
}
