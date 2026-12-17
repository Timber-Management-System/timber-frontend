import type { ReactNode } from 'react';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import type { FormErrors, InspectionFormData } from '../types';
import { formatDate, getDefectTypePatch, getStatusForGrade } from '../utils/inspection-helpers';
import { DEFECT_SEVERITY_OPTIONS, DEFECT_TYPE_OPTIONS } from '../utils/inspection-options';
import { EvidenceUploader } from './EvidenceUploader';
import { FormField } from './FormField';
import { GradeBadge, StatusBadge } from './InspectionBadges';

import styles from '../styles/quality-grading.module.css';

interface DefectsResultStepProps {
  form: InspectionFormData;
  errors: FormErrors;
  onChange: (patch: Partial<InspectionFormData>) => void;
}

function ResultItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.detail}>
      <dt className={styles.detailLabel}>{label}</dt>
      <dd className={styles.detailValue}>{children}</dd>
    </div>
  );
}

/** Wizard step 3: sections 05 (Defects), 06 (Evidence) and 07 (Result summary). */
export function DefectsResultStep({ form, errors, onChange }: DefectsResultStepProps) {
  const t = useT();
  const noDefect = form.defectType === 'NONE';

  return (
    <>
      <section className={styles.formSection} aria-labelledby="qi-sec-05">
        <h3 id="qi-sec-05" className={styles.sectionTitle}>
          <span className={styles.sectionNumber}>05</span>
          {t('qualityGrading.section.defects')}
        </h3>
        <div className={styles.formGrid}>
          <FormField label={t('qualityGrading.field.defectType')}>
            {(control) => (
              <select
                {...control}
                className={styles.control}
                value={form.defectType}
                onChange={(event) =>
                  onChange(getDefectTypePatch(event.target.value as InspectionFormData['defectType'], form))
                }
              >
                {DEFECT_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(`qualityGrading.defectType.${option.value}`)}
                  </option>
                ))}
              </select>
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.severity')}>
            {(control) => (
              <select
                {...control}
                className={styles.control}
                value={form.severity}
                disabled={noDefect}
                onChange={(event) => onChange({ severity: event.target.value as InspectionFormData['severity'] })}
              >
                {DEFECT_SEVERITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(`qualityGrading.severity.${option.value}`)}
                  </option>
                ))}
              </select>
            )}
          </FormField>

          <FormField
            label={t('qualityGrading.field.affectedQuantity')}
            error={errors.affectedQuantity}
            hint={noDefect
              ? t('qualityGrading.field.affectedHintNone')
              : t('qualityGrading.field.affectedQuantityHint', { max: form.quantity || 0 })}
          >
            {(control) => (
              <input
                {...control}
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                className={styles.control}
                value={form.affectedQuantity}
                disabled={noDefect}
                onChange={(event) => onChange({ affectedQuantity: event.target.value })}
              />
            )}
          </FormField>

          <FormField
            label={t('qualityGrading.field.affectedVolume')}
            error={errors.affectedVolume}
            hint={noDefect
              ? t('qualityGrading.field.affectedHintNone')
              : t('qualityGrading.field.affectedVolumeHint', { max: form.volume || 0 })}
          >
            {(control) => (
              <input
                {...control}
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                className={styles.control}
                value={form.affectedVolume}
                disabled={noDefect}
                onChange={(event) => onChange({ affectedVolume: event.target.value })}
              />
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.defectDescription')} wide>
            {(control) => (
              <textarea
                {...control}
                className={`${styles.control} ${styles.textarea}`}
                rows={3}
                placeholder={t('qualityGrading.field.defectDescriptionPlaceholder')}
                value={form.defectDescription}
                onChange={(event) => onChange({ defectDescription: event.target.value })}
              />
            )}
          </FormField>

          <FormField label={t('qualityGrading.field.remarks')} wide>
            {(control) => (
              <textarea
                {...control}
                className={`${styles.control} ${styles.textarea}`}
                rows={3}
                placeholder={t('qualityGrading.field.remarksPlaceholder')}
                value={form.remarks}
                onChange={(event) => onChange({ remarks: event.target.value })}
              />
            )}
          </FormField>
        </div>
      </section>

      <section className={styles.formSection} aria-labelledby="qi-sec-06">
        <h3 id="qi-sec-06" className={styles.sectionTitle}>
          <span className={styles.sectionNumber}>06</span>
          {t('qualityGrading.section.evidence')}
        </h3>
        <EvidenceUploader items={form.evidence} onChange={(evidence) => onChange({ evidence })} />
      </section>

      <section className={styles.formSection} aria-labelledby="qi-sec-07">
        <h3 id="qi-sec-07" className={styles.sectionTitle}>
          <span className={styles.sectionNumber}>07</span>
          {t('qualityGrading.section.result')}
        </h3>
        <dl className={styles.detailGrid}>
          <ResultItem label={t('qualityGrading.result.selectedGrade')}>
            {form.grade ? <GradeBadge grade={form.grade} /> : t('qualityGrading.result.notSelected')}
          </ResultItem>
          <ResultItem label={t('qualityGrading.result.status')}>
            <StatusBadge status={getStatusForGrade(form.grade)} />
          </ResultItem>
          <ResultItem label={t('qualityGrading.result.date')}>{form.inspectionDate ? formatDate(form.inspectionDate) : '-'}</ResultItem>
          <ResultItem label={t('qualityGrading.result.inspector')}>
            {form.inspector || t('qualityGrading.table.unassigned')}
          </ResultItem>
        </dl>
        <p className={styles.sectionIntro}>
          {t('qualityGrading.result.note')}
        </p>
      </section>
    </>
  );
}
