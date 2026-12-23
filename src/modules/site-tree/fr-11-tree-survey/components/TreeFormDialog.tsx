'use client';

/**
 * FR-11 · S-18.6 Add tree (dialog) and S-03.4 Tree survey – mobile. Also used to edit a tree.
 * Tree ID and estimated volume are filled in by the system. Choosing a protected species saves the
 * tree as Protected and blocks it from felling (BR-02).
 * Large inputs and buttons so it works on a phone in the field (WR-01).
 */
import { useEffect, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { USE_MOCK_API } from '@/shared/lib/api-client';
import { useSession } from '@/shared/lib/auth/SessionProvider';
import { OsmMap } from '@/web-requirements/wr-06-map-view';
import { useT } from '@/web-requirements/wr-08-multi-language';

import {
  createTree,
  estimateVolume,
  isProtected,
  listAllTrees,
  nextTreeId,
  treeSaveError,
  updateTree,
  type SpeciesOption,
  uploadTreePhoto,
} from '../api/tree-survey.api';
import { useOnline } from '../hooks/useOnline';
import type { SiteLotOption } from '../hooks/useTreeFormOptions';
import { toFormValues, toTreeInput, validateTree, type TreeErrors } from '../schemas/tree-survey.schema';
import type { SurveyTree, TreeFormValues } from '../types/tree-survey.types';

import styles from './TreeSurvey.module.css';

const FORM_ID = 'tree-form';

type GpsState = { status: 'idle' | 'loading' | 'ok' | 'error'; accuracy?: number };

export function TreeFormDialog({
  tree,
  siteLots,
  species,
  defaultSiteLotId,
  onClose,
  onSaved,
}: {
  /** The tree to edit; leave out to add a new one. */
  tree?: SurveyTree;
  siteLots: SiteLotOption[];
  /** Species from master data, with the BR-02 protected flag. */
  species: SpeciesOption[];
  /** Site/lot picked in the page filter, so new trees start there. */
  defaultSiteLotId?: string;
  onClose: () => void;
  onSaved: (tree: SurveyTree, created: boolean, photoFailed: boolean) => void;
}) {
  const t = useT();
  const { user } = useSession();
  const online = useOnline();
  const [values, setValues] = useState<TreeFormValues>(() => toFormValues(tree ?? null, defaultSiteLotId));
  const [errors, setErrors] = useState<TreeErrors>({});
  // The pin on the map follows the latitude / longitude fields once both hold a valid point.
  const lat = Number(values.latitude);
  const lng = Number(values.longitude);
  const pin =
    values.latitude.trim() !== '' && values.longitude.trim() !== '' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
      ? { latitude: lat, longitude: lng }
      : null;
  const [newId, setNewId] = useState('');
  const [gps, setGps] = useState<GpsState>({ status: 'idle' });
  const [saving, setSaving] = useState(false);
  /** i18n key of the message shown above the form when a save fails. */
  const [failed, setFailed] = useState<string | null>(null);
  const [added, setAdded] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  // The next Tree ID, shown as "TREE-035 (auto)".
  useEffect(() => {
    if (tree || !USE_MOCK_API) return; // the backend gives the tag when the tree is saved
    listAllTrees()
      .then((all) => setNewId(nextTreeId(all)))
      .catch(() => setNewId(''));
  }, [tree, added]);

  const siteLotLabel = siteLots.find((s) => s.value === values.siteLotId)?.label ?? '';
  const err = (key: keyof TreeFormValues) => (errors[key] ? t(errors[key]!) : undefined);
  const set = <K extends keyof TreeFormValues>(key: K, value: TreeFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const girth = Number(values.girth);
  const height = Number(values.height);
  const volume = girth > 0 && height > 0 ? estimateVolume(girth, height) : null;

  async function save(addAnother: boolean) {
    const found = validateTree(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setFailed(null);
    try {
      const input = toTreeInput(values, siteLotLabel);
      let result = tree
        ? await updateTree(tree.id, input, tree.version)
        : await createTree(input, user?.fullName ?? '');
      // The tree is saved by now: a refused photo must not lead to saving the tree a second time.
      let photoFailed = false;
      if (photoFile) {
        try {
          result = await uploadTreePhoto(result, photoFile);
        } catch {
          photoFailed = true;
        }
      }
      onSaved(result, !tree, photoFailed);
      if (addAnother) {
        // Same site/lot and species, ready for the next tree.
        setValues({ ...toFormValues(null, values.siteLotId), species: values.species });
        setPhotoFile(null);
        setGps({ status: 'idle' });
        setAdded(result.treeId);
      } else {
        onClose();
      }
    } catch (error) {
      const { field, key } = treeSaveError(error);
      if (field) setErrors({ [field]: key });
      else setFailed(key);
    } finally {
      setSaving(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void save(false);
  }

  // "Capture GPS" asks the browser for the device position (GPS on phones, Wi-Fi on laptops).
  function captureGps() {
    if (!('geolocation' in navigator)) {
      setGps({ status: 'error' });
      return;
    }
    setGps({ status: 'loading' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValues((v) => ({
          ...v,
          latitude: pos.coords.latitude.toFixed(6),
          longitude: pos.coords.longitude.toFixed(6),
        }));
        setErrors((e) => ({ ...e, latitude: undefined, longitude: undefined }));
        setGps({ status: 'ok', accuracy: Math.round(pos.coords.accuracy) });
      },
      () => setGps({ status: 'error' }),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  const title = tree
    ? t('treeSurvey.form.editTitle', { id: tree.treeId })
    : siteLotLabel
      ? t('treeSurvey.form.newTitleAt', { site: siteLotLabel })
      : t('treeSurvey.form.newTitle');

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('treeSurvey.module')}
      title={title}
      description={t('treeSurvey.form.description')}
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <>
          {!tree && (
            <Button variant="secondary" onClick={() => void save(true)} disabled={saving}>
              {t('treeSurvey.form.saveAndAdd')}
            </Button>
          )}
          <Button type="submit" form={FORM_ID} loading={saving}>
            {tree ? t('common.saveChanges') : t('treeSurvey.form.save')}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate className={styles.form}>
        {!online && <Callout tone="warn">{t('treeSurvey.form.offline')}</Callout>}
        {added && <Callout tone="ok">{t('treeSurvey.createdMsg', { id: added })}</Callout>}
        {failed && <Callout tone="crit">{t(failed)}</Callout>}

        <FormSection number="01" title={t('treeSurvey.section.tree')}>
          <SelectField
            label={t('treeSurvey.field.siteLot')}
            value={values.siteLotId}
            onChange={(e) => set('siteLotId', e.target.value)}
            placeholder={t('treeSurvey.form.selectSiteLot')}
            options={siteLots}
            error={err('siteLotId')}
            required
          />
          <TextField
            label={t('treeSurvey.field.treeId')}
            value={
              tree
                ? tree.treeId
                : newId
                  ? t('treeSurvey.form.auto', { id: newId })
                  : USE_MOCK_API
                    ? '…'
                    : t('treeSurvey.form.autoAssigned')
            }
            readOnly
          />
          <SelectField
            label={t('treeSurvey.field.species')}
            value={values.species}
            onChange={(e) => set('species', e.target.value)}
            placeholder={t('treeSurvey.form.selectSpecies')}
            options={species.map((s) => ({
              value: s.name,
              label: s.protected ? `${s.name} – ${t('treeSurvey.form.protected')}` : s.name,
            }))}
            error={err('species')}
            required
          />
          <TextField
            label={t('treeSurvey.field.volume')}
            value={volume !== null ? t('treeSurvey.form.calculated', { volume }) : t('treeSurvey.form.calculatedEmpty')}
            readOnly
          />
          <TextField
            label={t('treeSurvey.field.girth')}
            inputMode="decimal"
            placeholder="0"
            value={values.girth}
            onChange={(e) => set('girth', e.target.value)}
            error={err('girth')}
            required
          />
          <TextField
            label={t('treeSurvey.field.height')}
            inputMode="decimal"
            placeholder="0.0"
            value={values.height}
            onChange={(e) => set('height', e.target.value)}
            error={err('height')}
            required
          />
          {isProtected(values.species, species) && (
            <FullWidth>
              <Callout tone="crit">{t('treeSurvey.form.protectedChosen')}</Callout>
            </FullWidth>
          )}
        </FormSection>

        <FormSection number="02" title={t('treeSurvey.section.location')}>
          <FullWidth>
            <OsmMap
              markers={
                pin
                  ? [
                      {
                        id: 'pick',
                        latitude: pin.latitude,
                        longitude: pin.longitude,
                        label: t('treeSurvey.map.picked'),
                        tone: 'ok',
                      },
                    ]
                  : []
              }
              selectedId={pin ? 'pick' : null}
              onMapClick={(latitude, longitude) => {
                setValues((v) => ({ ...v, latitude: String(latitude), longitude: String(longitude) }));
                setErrors((e) => ({ ...e, latitude: undefined, longitude: undefined }));
              }}
              ariaLabel={t('treeSurvey.map.form')}
              height={240}
              singleZoom={16}
            />
          </FullWidth>
          <TextField
            label={t('treeSurvey.field.latitude')}
            icon="mapPin"
            inputMode="decimal"
            placeholder="7.0000"
            value={values.latitude}
            onChange={(e) => set('latitude', e.target.value)}
            error={err('latitude')}
            required
          />
          <TextField
            label={t('treeSurvey.field.longitude')}
            icon="mapPin"
            inputMode="decimal"
            placeholder="80.0000"
            value={values.longitude}
            onChange={(e) => set('longitude', e.target.value)}
            error={err('longitude')}
            required
          />
          <FullWidth>
            <Button
              variant="secondary"
              leftIcon={<Icon name="mapPin" />}
              onClick={captureGps}
              loading={gps.status === 'loading'}
            >
              {t('treeSurvey.form.captureGps')}
            </Button>
          </FullWidth>
          {gps.status === 'ok' && (
            <FullWidth>
              <Callout tone="ok">{t('treeSurvey.form.gpsFound', { accuracy: gps.accuracy ?? 0 })}</Callout>
            </FullWidth>
          )}
          {gps.status === 'error' && (
            <FullWidth>
              <Callout tone="warn">{t('treeSurvey.form.gpsBlocked')}</Callout>
            </FullWidth>
          )}
          <FullWidth>
            {/* On phones this opens the camera. The file is uploaded after the tree is saved. */}
            <label className={styles.photo}>
              <Icon name="file" size={20} />
              <span>{values.photo || t('treeSurvey.form.photoHint')}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                capture="environment"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setPhotoFile(file);
                  set('photo', file?.name ?? '');
                }}
              />
            </label>
          </FullWidth>
          <FullWidth>
            <TextField
              label={t('treeSurvey.field.notes')}
              placeholder={t('treeSurvey.form.notesHint')}
              value={values.notes}
              onChange={(e) => set('notes', e.target.value)}
            />
          </FullWidth>
        </FormSection>
        {!isProtected(values.species, species) && <Callout tone="info">{t('treeSurvey.form.protectedInfo')}</Callout>}
      </form>
    </Dialog>
  );
}
