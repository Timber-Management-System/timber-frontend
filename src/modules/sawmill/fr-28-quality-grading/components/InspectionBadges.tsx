import type { InspectionStatus, QualityGrade } from '../types';
import { useT } from '@/web-requirements/wr-08-multi-language/I18nProvider';
import { Glyph, type GlyphName } from './InspectionIcons';

import styles from '../styles/quality-grading.module.css';

const STATUS_CLASS: Record<InspectionStatus, string> = {
  PASSED: styles.statusPassed,
  PENDING: styles.statusPending,
  REJECTED: styles.statusRejected,
  DRAFT: styles.statusDraft,
};

/** Icons next to the text, so status never relies on colour alone. */
const STATUS_ICON: Record<InspectionStatus, GlyphName> = {
  PASSED: 'dot',
  PENDING: 'dot',
  REJECTED: 'dot',
  DRAFT: 'dot',
};

export function StatusBadge({ status }: { status: InspectionStatus }) {
  const t = useT();
  return (
    <span className={`${styles.badge} ${STATUS_CLASS[status]}`}>
      <Glyph name={STATUS_ICON[status]} size={12} strokeWidth={2.4} />
      {t(`qualityGrading.status.${status}`)}
    </span>
  );
}

const GRADE_CLASS: Record<QualityGrade, string> = {
  A: styles.gradeA,
  B: styles.gradeB,
  C: styles.gradeC,
  REJECTED: styles.gradeRejected,
  NOT_GRADED: styles.gradeNone,
};

export function GradeBadge({ grade }: { grade: QualityGrade }) {
  const t = useT();
  if (grade === 'NOT_GRADED') {
    return (
      <span className={`${styles.badge} ${styles.gradeBadgeLetter} ${GRADE_CLASS[grade]}`}>
        <span aria-hidden="true">–</span>
        <span className={styles.srOnly}>{t(`qualityGrading.grade.${grade}`)}</span>
      </span>
    );
  }
  if (grade === 'REJECTED') {
    return <span className={`${styles.badge} ${GRADE_CLASS[grade]}`}>{t(`qualityGrading.grade.${grade}`)}</span>;
  }
  return (
    <span className={`${styles.badge} ${styles.gradeBadgeLetter} ${GRADE_CLASS[grade]}`}>
      <span aria-hidden="true">{grade}</span>
      <span className={styles.srOnly}>{t(`qualityGrading.grade.${grade}`)}</span>
    </span>
  );
}
