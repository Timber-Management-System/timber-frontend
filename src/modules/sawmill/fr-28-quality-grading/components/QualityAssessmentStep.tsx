import { Icon } from '@/shared/components/ui/Icon';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';

import { getValidationMessage } from '../schemas/inspection.schema';
import type { AssessmentCriterion, AssessmentResult, FormErrors, InspectionFormData, SelectableGrade } from '../types';
import { hasMajorDefect } from '../utils/inspection-helpers';
import { ASSESSMENT_RESULT_OPTIONS, CHECKLIST_CRITERIA, GRADE_CARDS } from '../utils/inspection-options';
import { GradeLimits } from './GradeLimits';
import { Glyph } from './InspectionIcons';

import styles from '../styles/quality-grading.module.css';

interface QualityAssessmentStepProps {
  form: InspectionFormData;
  errors: FormErrors;
  onChange: (patch: Partial<InspectionFormData>) => void;
}

const RESULT_CLASS: Record<AssessmentResult, string> = {
  PASS: styles.resultPass,
  MINOR_DEFECT: styles.resultMinor,
  MAJOR_DEFECT: styles.resultMajor,
  NOT_APPLICABLE: styles.resultNa,
};

/** Wizard step 2: sections 03 (Quality Grade) and 04 (Quality Assessment Checklist). */
export function QualityAssessmentStep({ form, errors, onChange }: QualityAssessmentStepProps) {
  const t = useT();
  const gradeError = errors.grade ? t('qualityGrading.validation.gradeRequired') : getValidationMessage(errors.grade);
  const showMajorWarning = form.grade === 'A' && hasMajorDefect(form.assessment);

  function setResult(criterion: AssessmentCriterion, result: AssessmentResult) {
    onChange({ assessment: { ...form.assessment, [criterion]: result } });
  }

  return (
    <>
      <section className={styles.formSection} aria-labelledby="qi-sec-03">
        <h3 id="qi-sec-03" className={styles.sectionTitle}>
          <span className={styles.sectionNumber}>03</span>
          {t('qualityGrading.section.grade')}
        </h3>
        <p className={styles.sectionIntro}>{t('qualityGrading.grade.intro')}</p>

        <div
          className={styles.gradeGrid}
          role="radiogroup"
          aria-labelledby="qi-sec-03"
          aria-invalid={gradeError ? true : undefined}
          aria-describedby={gradeError ? 'qi-grade-error' : undefined}
        >
          {GRADE_CARDS.map((card) => {
            const selected = form.grade === card.value;
            return (
              <label
                key={card.value}
                className={`${styles.gradeCard} ${selected ? styles.gradeCardSelected : ''} ${
                  card.value === 'REJECTED' ? styles.gradeCardReject : ''
                }`}
              >
                <input
                  type="radio"
                  name="qi-grade"
                  className={styles.visuallyHiddenInput}
                  value={card.value}
                  checked={selected}
                  onChange={() => onChange({ grade: card.value as SelectableGrade })}
                />
                <span className={styles.gradeMark} aria-hidden="true">
                  {card.value === 'REJECTED' ? <Glyph name="close" size={14} strokeWidth={2.4} /> : card.value}
                </span>
                <span className={styles.gradeText}>
                  <span className={styles.gradeTitle}>{t(`qualityGrading.grade.${card.value}`)}</span>
                  <span className={styles.gradeDescription}>{t(`qualityGrading.gradeCard.${card.value}`)}</span>
                </span>
                <span className={styles.gradeCheck} aria-hidden="true">
                  {selected && <Glyph name="tick" size={12} strokeWidth={3} />}
                </span>
              </label>
            );
          })}
        </div>
        {gradeError && (
          <p id="qi-grade-error" className={styles.error}>
            {gradeError}
          </p>
        )}
        <GradeLimits grade={form.grade} />
        {showMajorWarning && (
          <p className={styles.warning} role="status">
            <Icon name="warning" size={16} />
            {t('qualityGrading.grade.majorWarning')}
          </p>
        )}
      </section>

      <section className={styles.formSection} aria-labelledby="qi-sec-04">
        <h3 id="qi-sec-04" className={styles.sectionTitle}>
          <span className={styles.sectionNumber}>04</span>
          {t('qualityGrading.section.checklist')}
        </h3>
        <p className={styles.sectionIntro}>
          {t('qualityGrading.checklist.intro')}
        </p>

        <div className={styles.checklist}>
          <div className={styles.checklistHead} aria-hidden="true">
            <span>{t('qualityGrading.checklist.criterion')}</span>
            <span>{t('qualityGrading.checklist.result')}</span>
          </div>
          {CHECKLIST_CRITERIA.map(({ key }) => (
            <div key={key} className={styles.checklistRow}>
              <span id={`qi-crit-${key}`} className={styles.criterion}>
                {t(`qualityGrading.criterion.${key}`)}
              </span>
              <div className={styles.resultGroup} role="radiogroup" aria-labelledby={`qi-crit-${key}`}>
                {ASSESSMENT_RESULT_OPTIONS.map((option) => {
                  const selected = form.assessment[key] === option.value;
                  return (
                    <label
                      key={option.value}
                      className={`${styles.resultOption} ${selected ? `${styles.resultSelected} ${RESULT_CLASS[option.value]}` : ''}`}
                    >
                      <input
                        type="radio"
                        name={`qi-result-${key}`}
                        className={styles.visuallyHiddenInput}
                        value={option.value}
                        checked={selected}
                        onChange={() => setResult(key, option.value)}
                      />
                      {t(`qualityGrading.result.${option.value}`)}
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
