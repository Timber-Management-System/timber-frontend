'use client';

/**
 * FR-10 · S-03.2 Register / edit site – popup with steps (approved layout from docs/templates/fr-module):
 *   (1) Site details --- (2) Location --- (3) Review
 * "Continue" checks only the current step; the last step saves.
 * Large inputs and buttons so it also works on a phone in the field (WR-01).
 */
import { useEffect, useState, type FormEvent } from 'react';

import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { RadioGroup } from '@/shared/components/ui/Checkbox';
import { Dialog } from '@/shared/components/ui/Dialog';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { Icon } from '@/shared/components/ui/Icon';
import { SelectField } from '@/shared/components/ui/SelectField';
import { Stepper } from '@/shared/components/ui/Stepper';
import { TextField } from '@/shared/components/ui/TextField';
import { OsmMap } from '@/web-requirements/wr-06-map-view';
import { useT } from '@/web-requirements/wr-08-multi-language';

import {
  DISTRICTS,
  createSiteLot,
  listAllSiteLots,
  listPermitOptions,
  siteLotSaveError,
  updateSiteLot,
} from '../api/site-lot.api';
import {
  STEP_FIELDS,
  firstStepWithError,
  toFormValues,
  toSiteLotInput,
  validateSiteLot,
  type SiteLotErrors,
} from '../schemas/site-lot.schema';
import type { OwnershipType, SiteLot, SiteLotFormValues } from '../types/site-lot.types';

import styles from './SiteLot.module.css';
import { OWNERSHIP, siteLotName } from './status';

const FORM_ID = 'site-lot-form';
const LAST_STEP = STEP_FIELDS.length - 1;

type GpsState = { status: 'idle' | 'loading' | 'ok' | 'error'; accuracy?: number };

export function SiteLotFormDialog({
  site,
  onClose,
  onSaved,
}: {
  /** The site/lot to edit; leave out to register a new one. */
  site?: SiteLot;
  onClose: () => void;
  onSaved: (site: SiteLot, created: boolean) => void;
}) {
  const t = useT();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<SiteLotFormValues>(() => toFormValues(site ?? null));
  const [errors, setErrors] = useState<SiteLotErrors>({});
  // Permits come from FR-05; an edited lot keeps its own permit in the list even if it has since expired.
  const [permits, setPermits] = useState<string[]>([]);
  useEffect(() => {
    let cancelled = false;
    listPermitOptions()
      .then((list) => {
        if (!cancelled) setPermits(list);
      })
      .catch(() => {
        if (!cancelled) setPermits([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const permitOptions = site?.permit && !permits.includes(site.permit) ? [site.permit, ...permits] : permits;
  // The pin on the map follows the latitude / longitude fields once both hold a valid point.
  const lat = Number(values.latitude);
  const lng = Number(values.longitude);
  const pin =
    values.latitude.trim() !== '' && values.longitude.trim() !== '' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
      ? { latitude: lat, longitude: lng }
      : null;
  const [others, setOthers] = useState<SiteLot[]>([]);
  const [gps, setGps] = useState<GpsState>({ status: 'idle' });
  const [saving, setSaving] = useState(false);
  /** i18n key of the message shown above the form when a save fails. */
  const [failed, setFailed] = useState<string | null>(null);

  // Every other site/lot, for the "same site and lot number" check.
  useEffect(() => {
    listAllSiteLots()
      .then((all) => setOthers(all.filter((s) => s.id !== site?.id)))
      .catch(() => setOthers([]));
  }, [site?.id]);

  const steps = [t('siteLot.step.details'), t('siteLot.step.location'), t('siteLot.step.review')];
  const err = (key: keyof SiteLotFormValues) => (errors[key] ? t(errors[key]!) : undefined);
  const set = <K extends keyof SiteLotFormValues>(key: K, value: SiteLotFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  /** Check this step's fields, then move on. */
  function next() {
    const found = validateSiteLot(values, others, STEP_FIELDS[step]);
    setErrors(found);
    if (Object.keys(found).length === 0) setStep((s) => s + 1);
  }

  async function save() {
    const found = validateSiteLot(values, others);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      setStep(Math.max(0, firstStepWithError(found))); // show the step with the problem
      return;
    }
    setSaving(true);
    setFailed(null);
    try {
      const input = toSiteLotInput(values);
      const result = site ? await updateSiteLot(site.id, input, site.version) : await createSiteLot(input);
      onSaved(result, !site);
      onClose();
    } catch (error) {
      const { field, key } = siteLotSaveError(error);
      if (field) {
        setErrors({ [field]: key });
        setStep(Math.max(0, firstStepWithError({ [field]: key })));
      } else {
        setFailed(key);
      }
    } finally {
      setSaving(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault(); // Enter in a field = Continue, or Save on the last step
    if (step < LAST_STEP) next();
    else void save();
  }

  // "Use my location" asks the browser for the device position (GPS on phones, Wi-Fi on laptops).
  function useMyLocation() {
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

  const review: [string, string][] = [
    [t('siteLot.field.siteName'), values.siteName || '-'],
    [t('siteLot.field.lotNumber'), values.lotNumber || '-'],
    [t('siteLot.field.district'), values.district || '-'],
    [t('siteLot.field.gnDivision'), values.gnDivision || '-'],
    [t('siteLot.field.owner'), values.owner || '-'],
    [t('siteLot.field.ownershipType'), t(`siteLot.ownership.${values.ownershipType}`)],
    [t('siteLot.field.area'), values.area || '-'],
    [t('siteLot.field.linkedPermit'), values.permit || '-'],
    [t('siteLot.field.accessNotes'), values.accessNotes || '-'],
    [t('siteLot.col.gps'), values.latitude && values.longitude ? `${values.latitude}, ${values.longitude}` : '-'],
  ];

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      bodyTone="sections"
      eyebrow={t('siteLot.module')}
      title={site ? t('siteLot.form.editTitle', { name: siteLotName(site) }) : t('siteLot.form.newTitle')}
      description={t('siteLot.form.description')}
      subheader={
        <Stepper
          steps={steps}
          current={step}
          label={t('common.progress')}
          completedLabel={t('common.completed')}
          onStepClick={saving ? undefined : setStep}
        />
      }
      closeLabel={t('common.close')}
      dismissible={!saving}
      footerStart={
        <Button variant="ghost" onClick={onClose} disabled={saving}>
          {t('common.cancel')}
        </Button>
      }
      footer={
        <>
          {step > 0 && (
            <Button variant="secondary" onClick={() => setStep((s) => s - 1)} disabled={saving}>
              {t('common.back')}
            </Button>
          )}
          <Button type="submit" form={FORM_ID} loading={saving}>
            {step < LAST_STEP ? t('common.continue') : site ? t('common.saveChanges') : t('siteLot.form.save')}
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={onSubmit} noValidate className={styles.form}>
        {failed && <Callout tone="crit">{t(failed)}</Callout>}

        {step === 0 && (
          <>
            <FormSection number="01" title={t('siteLot.section.siteLot')}>
              <TextField
                label={t('siteLot.field.siteName')}
                placeholder="e.g. Site C"
                value={values.siteName}
                onChange={(e) => set('siteName', e.target.value)}
                error={err('siteName')}
                required
                autoFocus
              />
              <TextField
                label={t('siteLot.field.lotNumber')}
                placeholder="e.g. Lot 2"
                value={values.lotNumber}
                onChange={(e) => set('lotNumber', e.target.value)}
                error={err('lotNumber')}
                required
              />
              <SelectField
                label={t('siteLot.field.district')}
                value={values.district}
                onChange={(e) => set('district', e.target.value)}
                placeholder={t('siteLot.form.selectDistrict')}
                options={DISTRICTS.map((d) => ({ value: d, label: d }))}
                error={err('district')}
                required
              />
              <TextField
                label={t('siteLot.field.gnDivision')}
                placeholder="e.g. Buttala"
                value={values.gnDivision}
                onChange={(e) => set('gnDivision', e.target.value)}
              />
            </FormSection>
            <FormSection number="02" title={t('siteLot.section.ownership')}>
              <TextField
                label={t('siteLot.field.owner')}
                placeholder={t('siteLot.form.ownerHint')}
                value={values.owner}
                onChange={(e) => set('owner', e.target.value)}
                error={err('owner')}
                required
              />
              <RadioGroup
                legend={t('siteLot.field.ownershipType')}
                name="ownership-type"
                inline
                value={values.ownershipType}
                onChange={(v) => set('ownershipType', v as OwnershipType)}
                options={OWNERSHIP.map((o) => ({ value: o, label: t(`siteLot.ownership.${o}`) }))}
              />
              <TextField
                label={t('siteLot.field.area')}
                inputMode="decimal"
                placeholder="0.0"
                value={values.area}
                onChange={(e) => set('area', e.target.value)}
                error={err('area')}
                required
              />
              <SelectField
                label={t('siteLot.field.linkedPermit')}
                value={values.permit}
                onChange={(e) => set('permit', e.target.value)}
                error={err('permit')}
                placeholder={t('siteLot.form.selectPermit')}
                options={permitOptions.map((p) => ({ value: p, label: p }))}
              />
              <FullWidth>
                <TextField
                  label={t('siteLot.field.accessNotes')}
                  placeholder={t('siteLot.form.accessHint')}
                  value={values.accessNotes}
                  onChange={(e) => set('accessNotes', e.target.value)}
                />
              </FullWidth>
            </FormSection>
          </>
        )}

        {step === 1 && (
          <FormSection number="03" title={t('siteLot.section.location')} description={t('siteLot.form.gpsHint')}>
            <FullWidth>
              <OsmMap
                markers={
                  pin
                    ? [
                        {
                          id: 'pick',
                          latitude: pin.latitude,
                          longitude: pin.longitude,
                          label: t('siteLot.map.picked'),
                          tone: 'brand',
                        },
                      ]
                    : []
                }
                selectedId={pin ? 'pick' : null}
                onMapClick={(latitude, longitude) => {
                  setValues((v) => ({ ...v, latitude: String(latitude), longitude: String(longitude) }));
                  setErrors((e) => ({ ...e, latitude: undefined, longitude: undefined }));
                }}
                ariaLabel={t('siteLot.map.form')}
                height={260}
              />
            </FullWidth>
            <TextField
              label={t('siteLot.field.latitude')}
              icon="mapPin"
              inputMode="decimal"
              placeholder="7.0000"
              value={values.latitude}
              onChange={(e) => set('latitude', e.target.value)}
              error={err('latitude')}
              required
              autoFocus
            />
            <TextField
              label={t('siteLot.field.longitude')}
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
                onClick={useMyLocation}
                loading={gps.status === 'loading'}
              >
                {t('siteLot.form.useMyLocation')}
              </Button>
            </FullWidth>
            {gps.status === 'ok' && (
              <FullWidth>
                <Callout tone="ok">{t('siteLot.form.locationFound', { accuracy: gps.accuracy ?? 0 })}</Callout>
              </FullWidth>
            )}
            {gps.status === 'error' && (
              <FullWidth>
                <Callout tone="warn">{t('siteLot.form.locationBlocked')}</Callout>
              </FullWidth>
            )}
          </FormSection>
        )}

        {step === LAST_STEP && (
          <FormSection
            number="04"
            title={t('siteLot.section.review')}
            description={t('siteLot.form.reviewHint')}
            columns={1}
          >
            <dl className={styles.details}>
              {review.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </FormSection>
        )}
      </form>
    </Dialog>
  );
}
