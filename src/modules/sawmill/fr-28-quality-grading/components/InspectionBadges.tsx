import type { InspectionStatus, QualityGrade } from '../types';
import { GRADE_LABELS, STATUS_LABELS } from '../utils/inspection-options';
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
  PASSED: 'tick',
  PENDING: 'clock',
  REJECTED: 'close',
  DRAFT: 'pencil',
};

export function StatusBadge({ status }: { status: InspectionStatus }) {
  return (
    <span className={`${styles.badge} ${STATUS_CLASS[status]}`}>
      <Glyph name={STATUS_ICON[status]} size={12} strokeWidth={2.4} />
      {STATUS_LABELS[status]}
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
  if (grade === 'NOT_GRADED') {
    return (
      <span className={`${styles.badge} ${styles.gradeBadgeLetter} ${GRADE_CLASS[grade]}`}>
        <span aria-hidden="true">–</span>
        <span className={styles.srOnly}>{GRADE_LABELS[grade]}</span>
      </span>
    );
  }
  if (grade === 'REJECTED') {
    return <span className={`${styles.badge} ${GRADE_CLASS[grade]}`}>{GRADE_LABELS[grade]}</span>;
  }
  return (
    <span className={`${styles.badge} ${styles.gradeBadgeLetter} ${GRADE_CLASS[grade]}`}>
      <span aria-hidden="true">{grade}</span>
      <span className={styles.srOnly}>{GRADE_LABELS[grade]}</span>
    </span>
  );
}
