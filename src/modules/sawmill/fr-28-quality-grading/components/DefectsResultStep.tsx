import type { ReactNode } from 'react';

import type { FormErrors, InspectionFormData } from '../types';
import { formatDate, getDefectTypePatch, getInspectorLabel, getStatusForGrade } from '../utils/inspection-helpers';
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
  const noDefect = form.defectType === 'NONE';

  return (
    <>
      <section className={styles.formSection} aria-labelledby="qi-sec-05">
        <h3 id="qi-sec-05" className={styles.sectionTitle}>
          <span className={styles.sectionNumber}>05</span>
          Defect Information
        </h3>
        <div className={styles.formGrid}>
          <FormField label="Defect type">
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
                    {option.label}
                  </option>
                ))}
              </select>
            )}
          </FormField>

          <FormField label="Severity">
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
                    {option.label}
                  </option>
                ))}
              </select>
            )}
          </FormField>

          <FormField
            label="Affected quantity"
            error={errors.affectedQuantity}
            hint={noDefect ? 'Not needed when there is no defect.' : `Cannot exceed ${form.quantity || 0} pieces.`}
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
            label="Affected volume (m³)"
            error={errors.affectedVolume}
            hint={noDefect ? 'Not needed when there is no defect.' : `Cannot exceed ${form.volume || 0} m³.`}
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

          <FormField label="Defect description" wide>
            {(control) => (
              <textarea
                {...control}
                className={`${styles.control} ${styles.textarea}`}
                rows={3}
                placeholder="Describe the location and nature of defects..."
                value={form.defectDescription}
                onChange={(event) => onChange({ defectDescription: event.target.value })}
              />
            )}
          </FormField>

          <FormField label="Inspection remarks" wide>
            {(control) => (
              <textarea
                {...control}
                className={`${styles.control} ${styles.textarea}`}
                rows={3}
                placeholder="Add final inspection remarks..."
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
          Inspection Evidence
        </h3>
        <EvidenceUploader items={form.evidence} onChange={(evidence) => onChange({ evidence })} />
      </section>

      <section className={styles.formSection} aria-labelledby="qi-sec-07">
        <h3 id="qi-sec-07" className={styles.sectionTitle}>
          <span className={styles.sectionNumber}>07</span>
          Inspection Result
        </h3>
        <dl className={styles.detailGrid}>
          <ResultItem label="Selected grade">
            {form.grade ? <GradeBadge grade={form.grade} /> : 'Not selected'}
          </ResultItem>
          <ResultItem label="Inspection status">
            <StatusBadge status={getStatusForGrade(form.grade)} />
          </ResultItem>
          <ResultItem label="Inspection date">{form.inspectionDate ? formatDate(form.inspectionDate) : '—'}</ResultItem>
          <ResultItem label="Inspector">{getInspectorLabel(form.inspector)}</ResultItem>
        </dl>
        <p className={styles.sectionIntro}>
          Grades A, B and C are recorded as Passed and Rejected as Rejected when you submit. This is a demonstration
          rule for the frontend.
        </p>
      </section>
    </>
  );
}
