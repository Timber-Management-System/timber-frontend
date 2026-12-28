'use client';

/**
 * S-22.2 Species detail: names (English, Sinhala, Tamil), properties used in calculations,
 * legal status, and where the species is used. Only the Details tab exists in phase 1; the
 * other tabs arrive with grades (phase 2), usage and history (phase 6).
 * Species are never deleted (BR-09): the red button deactivates.
 */
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

import { PageHeader } from '@/shared/components/layout/PageHeader';
import { Button } from '@/shared/components/ui/Button';
import { Callout } from '@/shared/components/ui/Callout';
import { Checkbox, RadioGroup } from '@/shared/components/ui/Checkbox';
import { SelectField } from '@/shared/components/ui/SelectField';
import { TextField } from '@/shared/components/ui/TextField';
import { usePermission } from '@/shared/lib/auth/SessionProvider';
import { useT } from '@/web-requirements/wr-08-multi-language';

import { speciesGradeValue } from '../api/grade-rules-format';
import { listGrades } from '../api/grades.api';
import { speciesErrorCode, updateSpecies } from '../api/species.api';
import { useSpecies } from '../hooks/useSpecies';
import {
  GRADE_OPTIONS,
  NAME_MAX,
  TRADE_GROUPS,
  tradeGroupKey,
  toSpeciesInput,
  validateSpecies,
  valuesFromSpecies,
  type FieldErrors,
} from '../schemas/species.schema';
import type { Species, SpeciesErrorCode, SpeciesFormValues, SpeciesUsage } from '../types/species.types';

import { SpeciesDeactivateDialog } from './SpeciesDeactivateDialog';
import styles from './SpeciesDetailPage.module.css';

const USAGE_KEYS: Array<keyof SpeciesUsage> = [
  'fellingPermits',
  'surveyedTrees',
  'logsInYard',
  'stockItems',
  'priceListLines',
];
const TABS = ['details', 'grades', 'usedIn', 'history'] as const;

export function SpeciesDetailPage({ code }: { code: string }) {
  const t = useT();
  const { species, setSpecies, loading, error } = useSpecies(code);

  if (loading) {
    return (
      <div className={styles.page}>
        <p className={styles.muted}>{t('common.loading')}</p>
      </div>
    );
  }
  if (error || !species) {
    return (
      <div className={styles.page}>
        <Callout tone={error === 'NOT_FOUND' ? 'warn' : 'crit'}>
          {t(error === 'NOT_FOUND' || !error ? 'masterData.species.detail.notFound' : 'common.loadError')}
        </Callout>
        <p>
          <Link href="/audit-admin/master-data/species">{t('masterData.species.detail.back')}</Link>
        </p>
      </div>
    );
  }
  return <SpeciesDetailForm key={species.code} species={species} onChange={setSpecies} />;
}

function SpeciesDetailForm({ species, onChange }: { species: Species; onChange: (s: Species) => void }) {
  const t = useT();
  const canEdit = usePermission('users-settings', 'U');
  const [values, setValues] = useState<SpeciesFormValues>(valuesFromSpecies(species));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState<SpeciesErrorCode | null>(null);
  const [grades, setGrades] = useState(GRADE_OPTIONS);
  const [saving, setSaving] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const name = `${species.code} · ${species.nameEn}`;
  // A grade the species already has stays listed even if it was deactivated, so saving does not drop it silently.
  const gradeChoices = [...new Set([...grades, ...species.allowedGrades])];

  useEffect(() => {
    let active = true;
    listGrades()
      .then((rows) => {
        const sawn = rows.filter((g) => g.active && g.appliesTo === 'SAWN_TIMBER');
        if (active && sawn.length > 0) setGrades(sawn.map(speciesGradeValue));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const set = <K extends keyof SpeciesFormValues>(field: K, value: SpeciesFormValues[K]) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
    setMessage('');
  };
  const text = (field: keyof SpeciesFormValues) => (e: { target: { value: string } }) =>
    set(field, e.target.value as never);
  const errorText = (field: keyof SpeciesFormValues) => errors[field] && t(errors[field], { max: NAME_MAX });

  async function onSave(e: FormEvent) {
    e.preventDefault();
    const found = validateSpecies(values, false);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setFailed(null);
    try {
      const saved = await updateSpecies(species.code, toSpeciesInput(values));
      onChange(saved);
      setMessage(t('masterData.species.savedMsg', { name: saved.nameEn }));
    } catch (err) {
      setFailed(speciesErrorCode(err));
    } finally {
      setSaving(false);
    }
  }

  const yesNo = [
    { value: 'yes', label: t('masterData.yes') },
    { value: 'no', label: t('masterData.no') },
  ];
  const readOnly = !canEdit;

  return (
    <>
      <form className={styles.page} onSubmit={onSave} noValidate>
        <PageHeader
          breadcrumb={[
            { label: t('masterData.admin') },
            { label: t('masterData.title'), href: '/audit-admin/master-data' },
            { label: t('masterData.species.title'), href: '/audit-admin/master-data/species' },
            { label: species.nameEn },
          ]}
          title={name}
          actions={
            canEdit && (
              <>
                <Button
                  type="button"
                  variant={species.active ? 'danger' : 'secondary'}
                  onClick={() => setStatusOpen(true)}
                >
                  {t(
                    species.active ? 'masterData.species.deactivate.confirm' : 'masterData.species.reactivate.confirm',
                  )}
                </Button>
                <Button type="submit" loading={saving}>
                  {t('common.saveChanges')}
                </Button>
              </>
            )
          }
        />

        <div className={styles.tabs} role="tablist" aria-label={t('masterData.species.detail.tab.details')}>
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={tab === 'details'}
              disabled={tab !== 'details'}
              title={tab === 'details' ? undefined : t('masterData.soon')}
              className={styles.tab}
            >
              {t(`masterData.species.detail.tab.${tab}`)}
            </button>
          ))}
        </div>

        <div aria-live="polite" className={styles.messages}>
          {message && <Callout tone="ok">{message}</Callout>}
          {failed && (
            <Callout tone="crit">
              {t(
                failed === 'PROTECTED_BY_REGISTER'
                  ? 'masterData.species.errors.PROTECTED_BY_REGISTER'
                  : 'common.saveError',
              )}
            </Callout>
          )}
          {!species.active && (
            <Callout tone="warn">
              {t('masterData.species.detail.inactive', { reason: species.deactivationReason ?? '-' })}
            </Callout>
          )}
        </div>

        <div className={styles.layout}>
          <div className={styles.main}>
            <section className={styles.card} aria-labelledby="sp-names">
              <h2 id="sp-names" className={styles.cardTitle}>
                {t('masterData.species.detail.names')}
              </h2>
              <div className={styles.grid}>
                <TextField
                  label={t('masterData.species.field.code')}
                  value={values.code}
                  readOnly
                  inputClassName={styles.mono}
                />
                <TextField
                  label={t('masterData.species.field.scientific')}
                  value={values.scientificName}
                  onChange={text('scientificName')}
                  readOnly={readOnly}
                />
                <TextField
                  label={t('masterData.species.field.english')}
                  value={values.nameEn}
                  onChange={text('nameEn')}
                  error={errorText('nameEn')}
                  maxLength={NAME_MAX}
                  readOnly={readOnly}
                  required
                />
                <TextField
                  label={t('masterData.species.field.sinhala')}
                  value={values.nameSi}
                  onChange={text('nameSi')}
                  readOnly={readOnly}
                  lang="si"
                />
                <TextField
                  label={t('masterData.species.field.tamil')}
                  value={values.nameTa}
                  onChange={text('nameTa')}
                  readOnly={readOnly}
                  lang="ta"
                />
                <SelectField
                  label={t('masterData.species.field.group')}
                  options={TRADE_GROUPS.map((g) => ({ value: g, label: t(tradeGroupKey(g)) }))}
                  placeholder={t('masterData.species.field.selectGroup')}
                  value={values.tradeGroup}
                  onChange={text('tradeGroup')}
                  error={errorText('tradeGroup')}
                  disabled={readOnly}
                  required
                />
              </div>
            </section>

            <section className={styles.card} aria-labelledby="sp-calc">
              <h2 id="sp-calc" className={styles.cardTitle}>
                {t('masterData.species.detail.calc')}
              </h2>
              <div className={styles.grid}>
                <TextField
                  label={t('masterData.species.field.density')}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  value={values.airDryDensity}
                  onChange={text('airDryDensity')}
                  error={errorText('airDryDensity')}
                  readOnly={readOnly}
                />
                <TextField
                  label={t('masterData.species.field.yield')}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={100}
                  value={values.yieldTargetPct}
                  onChange={text('yieldTargetPct')}
                  error={errorText('yieldTargetPct')}
                  readOnly={readOnly}
                />
              </div>
              <fieldset className={styles.fieldset}>
                <legend className={styles.legend}>{t('masterData.species.field.grades')}</legend>
                <div className={styles.checks}>
                  {gradeChoices.map((g) => (
                    <Checkbox
                      key={g}
                      label={g}
                      checked={values.allowedGrades.includes(g)}
                      disabled={readOnly}
                      onChange={(e) =>
                        set(
                          'allowedGrades',
                          e.target.checked ? [...values.allowedGrades, g] : values.allowedGrades.filter((x) => x !== g),
                        )
                      }
                    />
                  ))}
                </div>
              </fieldset>
            </section>

            <section className={styles.card} aria-labelledby="sp-legal">
              <h2 id="sp-legal" className={styles.cardTitle}>
                {t('masterData.species.detail.legal')}
              </h2>
              <div className={styles.grid}>
                <RadioGroup
                  legend={t('masterData.species.field.protected')}
                  name="protected"
                  inline
                  options={yesNo}
                  value={values.protectedSpecies ? 'yes' : 'no'}
                  onChange={(v) => !readOnly && set('protectedSpecies', v === 'yes')}
                />
                <RadioGroup
                  legend={t('masterData.species.field.permit')}
                  name="permit"
                  inline
                  options={yesNo}
                  value={values.specialPermit ? 'yes' : 'no'}
                  onChange={(v) => !readOnly && set('specialPermit', v === 'yes')}
                />
                <div className={styles.full}>
                  <TextField
                    label={t('masterData.species.field.reference')}
                    placeholder={t('masterData.species.field.referencePlaceholder')}
                    value={values.legalReference}
                    onChange={text('legalReference')}
                    readOnly={readOnly}
                  />
                </div>
              </div>
            </section>
          </div>

          <aside className={styles.side}>
            <section className={styles.card} aria-labelledby="sp-used">
              <h2 id="sp-used" className={styles.cardTitle}>
                {t('masterData.species.detail.usedIn')}
              </h2>
              <dl className={styles.usedList}>
                {USAGE_KEYS.map((k) => (
                  <div key={k}>
                    <dt>{t(`masterData.species.usage.${k}`)}</dt>
                    <dd>{species.usage[k]}</dd>
                  </div>
                ))}
              </dl>
            </section>
            <p className={styles.note}>{t('masterData.species.detail.note')}</p>
          </aside>
        </div>
      </form>

      {statusOpen && (
        <SpeciesDeactivateDialog
          species={species}
          onClose={() => setStatusOpen(false)}
          onDone={(s) => {
            onChange(s);
            setMessage(
              t(s.active ? 'masterData.species.reactivatedMsg' : 'masterData.species.deactivatedMsg', {
                name: s.nameEn,
              }),
            );
          }}
        />
      )}
    </>
  );
}
