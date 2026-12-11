'use client';

/**
 * FR-05 · S-02.3 New felling permit (also edits a draft or pending permit).
 * A full page, not a popup: it is long, officers copy it from the paper permit, and they can
 * save a draft and come back. Steps: Permit details → Site & species → Quota → Review.
 *
 * Checks before saving (the backend repeats them, diagram B):
 *   - licence valid and covering the whole permit period (BR-06)
 *   - protected species can't be ticked (BR-02) – they are shown disabled with the reason
 *   - per-species quotas add up to the total
 */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { PageBody, SplitLayout } from '@/shared/components/layout/PageBody';
import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button, buttonClassName } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Card } from '@/shared/components/ui/Card';
import { Checkbox, RadioGroup } from '@/shared/components/ui/Checkbox';
import { DetailList } from '@/shared/components/ui/DetailList';
import { FormSection, FullWidth } from '@/shared/components/ui/FormSection';
import { SelectField } from '@/shared/components/ui/SelectField';
import { Stepper } from '@/shared/components/ui/Stepper';
import { TextAreaField } from '@/shared/components/ui/TextAreaField';
import { TextField } from '@/shared/components/ui/TextField';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { companyToday } from '@/shared/lib/dates';
import { formatDate, formatM3 } from '@/shared/lib/format';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

import {
  createFellingPermit,
  getFellingPermit,
  getPermitFormOptions,
  permitErrorKey,
  updateFellingPermit,
} from '../api/felling-permit.api';
import {
  DRAFT_FIELDS,
  emptyValues,
  firstStepWithError,
  STEP_FIELDS,
  sumSpeciesQuotas,
  toPermitInput,
  validatePermit,
  valuesFromPermit,
  type FieldErrors,
} from '../schemas/felling-permit.schema';
import type { FellingPermit, FellingPermitFormValues, PermitFormOptions } from '../types/felling-permit.types';

import styles from './FellingPermit.module.css';

const LIST_HREF = '/licence-permit/felling-permit';

export function FellingPermitFormPage({ permitId }: { permitId?: string }) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const today = companyToday();
  const canSave = usePermission('licences-permits', permitId ? 'U' : 'C');

  const [options, setOptions] = useState<PermitFormOptions | null>(null);
  const [existing, setExisting] = useState<FellingPermit | null>(null);
  const [values, setValues] = useState<FellingPermitFormValues>(emptyValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState<'draft' | 'final' | null>(null);
  const [saveError, setSaveError] = useState('');
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getPermitFormOptions(), permitId ? getFellingPermit(permitId) : Promise.resolve(null)])
      .then(([opts, permit]) => {
        if (cancelled) return;
        setOptions(opts);
        if (permit) {
          setExisting(permit);
          setValues(valuesFromPermit(permit));
        }
      })
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
    };
  }, [permitId]);

  const steps = [
    t('fellingPermit.step.details'),
    t('fellingPermit.step.site'),
    t('fellingPermit.step.quota'),
    t('fellingPermit.step.review'),
  ];
  const last = steps.length - 1;
  const locked = existing && existing.status !== 'DRAFT' && existing.status !== 'PENDING';
  const lots = options?.sites.find((s) => s.name === values.site)?.lots ?? [];

  const set = <K extends keyof FellingPermitFormValues>(key: K, value: FellingPermitFormValues[K]) => {
    setValues((v) => ({ ...v, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const toggle = (key: 'lots' | 'species', item: string, on: boolean) =>
    set(key, on ? [...values[key], item] : values[key].filter((x) => x !== item));
  const err = (field: keyof FellingPermitFormValues) => (errors[field] ? t(errors[field]!) : undefined);

  function next() {
    const found = validatePermit(values, options, today, STEP_FIELDS[step]);
    setErrors(found);
    if (Object.keys(found).length === 0) setStep((s) => Math.min(s + 1, last));
  }

  async function save(draft: boolean) {
    const found = validatePermit(values, options, today, draft ? DRAFT_FIELDS : STEP_FIELDS.flat());
    setErrors(found);
    if (Object.keys(found).length) {
      if (!draft) setStep(Math.max(0, firstStepWithError(found)));
      return;
    }
    setSaving(draft ? 'draft' : 'final');
    setSaveError('');
    try {
      const input = toPermitInput(values);
      const saved = existing
        ? await updateFellingPermit(existing.id, input, { draft })
        : await createFellingPermit(input, { draft });
      router.push(`${LIST_HREF}?saved=${encodeURIComponent(saved.permitNo)}&as=${draft ? 'draft' : 'sent'}`);
    } catch (error) {
      setSaveError(t(permitErrorKey(error)));
      setSaving(null);
    }
  }

  const title = existing ? t('fellingPermit.editTitle', { ref: existing.permitNo }) : t('fellingPermit.createTitle');

  if (!canSave) {
    return (
      <PageBody narrow>
        <PageHeader title={title} />
        <Callout tone="warn">{t('fellingPermit.noPermission')}</Callout>
      </PageBody>
    );
  }

  return (
    <PageBody>
      <PageHeader
        breadcrumb={[
          { label: t('fellingPermit.breadcrumb'), href: '/licence-permit/company-licence' },
          { label: t('fellingPermit.title'), href: LIST_HREF },
          { label: existing ? existing.permitNo : t('fellingPermit.newCrumb') },
        ]}
        title={title}
        actions={
          <>
            <Link href={LIST_HREF} className={buttonClassName({ variant: 'ghost' })}>
              {t('common.cancel')}
            </Link>
            {(!existing || existing.status === 'DRAFT') && (
              <Button
                variant="secondary"
                loading={saving === 'draft'}
                disabled={Boolean(saving) || !options}
                onClick={() => save(true)}
              >
                {t('common.saveDraft')}
              </Button>
            )}
          </>
        }
      />

      {loadError && <Callout tone="crit">{t('common.loadError')}</Callout>}
      {locked && <Callout tone="warn">{t('fellingPermit.lockedText')}</Callout>}

      {!loadError && !locked && (
        <>
          <div className={styles.stepper}>
            <Stepper
              steps={steps}
              current={step}
              label={t('common.progress')}
              completedLabel={t('common.completed')}
              onStepClick={setStep}
            />
          </div>

          <SplitLayout
            main={
              <form
                className={styles.form}
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  if (step === last) save(false);
                  else next();
                }}
              >
                {!options && <p className={styles.muted}>{t('common.loading')}</p>}

                {options && step === 0 && (
                  <FormSection number="01" title={t('fellingPermit.section.details')}>
                    <TextField
                      label={t('fellingPermit.field.permitNo')}
                      value={values.permitNo}
                      onChange={(e) => set('permitNo', e.target.value.toUpperCase())}
                      placeholder="FP-2026-007"
                      hint={t('fellingPermit.hint.permitNo')}
                      error={err('permitNo')}
                      inputClassName={styles.mono}
                      required
                    />
                    <SelectField
                      label={t('fellingPermit.field.licence')}
                      value={values.licenceNo}
                      onChange={(e) => set('licenceNo', e.target.value)}
                      placeholder={t('common.select')}
                      options={options.licences.map((l) => ({
                        value: l.licenceNo,
                        label: `${l.licenceNo} – ${l.holder}${l.expiresOn < today ? ` (${t('fellingPermit.expiredTag')})` : ''}`,
                      }))}
                      hint={t('fellingPermit.hint.licence')}
                      error={err('licenceNo')}
                      required
                    />
                    <SelectField
                      label={t('fellingPermit.field.issuedBy')}
                      value={values.issuedBy}
                      onChange={(e) => set('issuedBy', e.target.value)}
                      placeholder={t('common.select')}
                      options={options.authorities.map((a) => ({ value: a, label: a }))}
                      error={err('issuedBy')}
                      required
                    />
                    <div />
                    <TextField
                      label={t('fellingPermit.field.validFrom')}
                      type="date"
                      value={values.validFrom}
                      onChange={(e) => set('validFrom', e.target.value)}
                      error={err('validFrom')}
                      required
                    />
                    <TextField
                      label={t('fellingPermit.field.validUntil')}
                      type="date"
                      value={values.validUntil}
                      min={values.validFrom || undefined}
                      onChange={(e) => set('validUntil', e.target.value)}
                      error={err('validUntil')}
                      required
                    />
                  </FormSection>
                )}

                {options && step === 1 && (
                  <FormSection number="02" title={t('fellingPermit.section.site')}>
                    <SelectField
                      label={t('fellingPermit.field.site')}
                      value={values.site}
                      onChange={(e) => {
                        set('site', e.target.value);
                        set('lots', []);
                      }}
                      placeholder={t('common.select')}
                      options={options.sites.map((s) => ({ value: s.name, label: s.name }))}
                      error={err('site')}
                      required
                    />
                    <fieldset className={styles.checkGroup} aria-invalid={Boolean(errors.lots)}>
                      <legend>
                        {t('fellingPermit.field.lots')} <span aria-hidden="true">*</span>
                      </legend>
                      {lots.length === 0 && <span className={styles.muted}>{t('fellingPermit.pickSiteFirst')}</span>}
                      {lots.map((lot) => (
                        <Checkbox
                          key={lot}
                          label={lot}
                          checked={values.lots.includes(lot)}
                          onChange={(e) => toggle('lots', lot, e.target.checked)}
                        />
                      ))}
                      {errors.lots && <span className={styles.fieldError}>{err('lots')}</span>}
                    </fieldset>
                    <FullWidth>
                      <fieldset className={styles.checkGroup}>
                        <legend>
                          {t('fellingPermit.field.approvedSpecies')} <span aria-hidden="true">*</span>
                        </legend>
                        <div className={styles.checkGrid}>
                          {options.species.map((s) => {
                            const isProtected = options.protectedSpecies.includes(s);
                            return (
                              <Checkbox
                                key={s}
                                label={s}
                                description={isProtected ? t('fellingPermit.protectedTag') : undefined}
                                disabled={isProtected}
                                checked={values.species.includes(s)}
                                onChange={(e) => toggle('species', s, e.target.checked)}
                              />
                            );
                          })}
                        </div>
                        {errors.species && <span className={styles.fieldError}>{err('species')}</span>}
                      </fieldset>
                    </FullWidth>
                  </FormSection>
                )}

                {options && step === 2 && (
                  <FormSection number="03" title={t('fellingPermit.section.quota')}>
                    <FullWidth>
                      <RadioGroup
                        legend={t('fellingPermit.field.quotaType')}
                        name="quotaType"
                        inline
                        value={values.quotaType}
                        onChange={(v) => set('quotaType', v as FellingPermitFormValues['quotaType'])}
                        options={[
                          { value: 'VOLUME', label: t('fellingPermit.quotaType.VOLUME') },
                          { value: 'TREES', label: t('fellingPermit.quotaType.TREES') },
                        ]}
                      />
                    </FullWidth>
                    <TextField
                      label={t('fellingPermit.field.totalQuota')}
                      inputMode="decimal"
                      value={values.quotaM3}
                      onChange={(e) => set('quotaM3', e.target.value)}
                      hint={t('fellingPermit.hint.quota')}
                      error={err('quotaM3')}
                      required
                    />
                    {values.quotaType === 'TREES' ? (
                      <TextField
                        label={t('fellingPermit.field.quotaTrees')}
                        inputMode="numeric"
                        value={values.quotaTrees}
                        onChange={(e) => set('quotaTrees', e.target.value)}
                        error={err('quotaTrees')}
                        required
                      />
                    ) : (
                      <TextField
                        label={t('fellingPermit.field.volumeMethod')}
                        value={t(`fellingPermit.volumeMethod.${options.volumeMethod}`)}
                        hint={t('fellingPermit.hint.volumeMethod')}
                        readOnly
                      />
                    )}
                    {values.species.length > 1 && (
                      <FullWidth>
                        <fieldset className={styles.checkGroup}>
                          <legend>{t('fellingPermit.field.speciesQuota')}</legend>
                          <div className={styles.formRow}>
                            {values.species.map((s) => (
                              <TextField
                                key={s}
                                label={`${s} (m³)`}
                                inputMode="decimal"
                                value={values.speciesQuotas[s] ?? ''}
                                onChange={(e) => set('speciesQuotas', { ...values.speciesQuotas, [s]: e.target.value })}
                              />
                            ))}
                          </div>
                          <span className={errors.speciesQuotas ? styles.fieldError : styles.muted}>
                            {errors.speciesQuotas
                              ? err('speciesQuotas')
                              : t('fellingPermit.speciesSum', { sum: formatM3(sumSpeciesQuotas(values), locale) })}
                          </span>
                        </fieldset>
                      </FullWidth>
                    )}
                  </FormSection>
                )}

                {options && step === 3 && (
                  <FormSection number="04" title={t('fellingPermit.section.review')} columns={1}>
                    <p className={styles.muted}>{t('fellingPermit.reviewHint')}</p>
                    <TextAreaField
                      label={t('fellingPermit.field.notes')}
                      value={values.notes}
                      onChange={(e) => set('notes', e.target.value)}
                      hint={t('fellingPermit.hint.notes')}
                    />
                    <Callout tone="info">
                      {t('fellingPermit.documentsHint')}{' '}
                      <Link href="/licence-permit/permit-documents">{t('fellingPermit.documentsLink')}</Link>
                    </Callout>
                  </FormSection>
                )}

                {saveError && <Callout tone="crit">{saveError}</Callout>}

                <div className={styles.formActions}>
                  {step > 0 && (
                    <Button variant="secondary" onClick={() => setStep((s) => s - 1)} disabled={Boolean(saving)}>
                      {t('common.back')}
                    </Button>
                  )}
                  <Button type="submit" loading={saving === 'final'} disabled={Boolean(saving) || !options}>
                    {step === last ? t('fellingPermit.submit') : t('common.continue')}
                  </Button>
                </div>
              </form>
            }
            side={
              <>
                <Card title={t('ui.summary')}>
                  <DetailList
                    items={[
                      {
                        label: t('fellingPermit.field.permitNo'),
                        value: <span className={styles.mono}>{values.permitNo || '-'}</span>,
                      },
                      { label: t('fellingPermit.field.licence'), value: values.licenceNo || '-' },
                      {
                        label: t('fellingPermit.field.site'),
                        value: values.site
                          ? `${values.site}${values.lots.length ? ` · ${values.lots.join(', ')}` : ''}`
                          : '-',
                      },
                      { label: t('fellingPermit.field.species'), value: values.species.join(', ') || '-' },
                      { label: t('fellingPermit.field.quota'), value: values.quotaM3 ? `${values.quotaM3} m³` : '-' },
                      {
                        label: t('fellingPermit.field.valid'),
                        value:
                          values.validFrom && values.validUntil
                            ? `${formatDate(values.validFrom, locale)} – ${formatDate(values.validUntil, locale)}`
                            : '-',
                      },
                    ]}
                  />
                </Card>
                <Callout tone="warn" title={t('fellingPermit.rulesTitle')}>
                  {t('fellingPermit.rulesText')}
                </Callout>
              </>
            }
          />
        </>
      )}
    </PageBody>
  );
}
