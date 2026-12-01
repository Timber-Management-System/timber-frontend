/**
 * Static display options for FR-28 (labels and descriptions). These are frontend demonstration
 * choices taken from the wireframe, not a business-rule specification.
 *
 * User-facing text lives here (not in components) so it can move to i18n keys in one place later (WR-08).
 */
import type {
  AssessmentCriterion,
  AssessmentResult,
  DefectSeverity,
  DefectType,
  InspectionStatus,
  QualityGrade,
  SelectableGrade,
} from '../types';

export const GRADE_CARDS: { value: SelectableGrade; title: string; description: string }[] = [
  { value: 'A', title: 'Grade A', description: 'Premium Quality' },
  { value: 'B', title: 'Grade B', description: 'Good Quality' },
  { value: 'C', title: 'Grade C', description: 'Acceptable Quality' },
  { value: 'REJECTED', title: 'Rejected', description: 'Does not meet requirements' },
];

export const GRADE_LABELS: Record<QualityGrade, string> = {
  A: 'Grade A',
  B: 'Grade B',
  C: 'Grade C',
  REJECTED: 'Rejected',
  NOT_GRADED: 'Not graded',
};

export const STATUS_LABELS: Record<InspectionStatus, string> = {
  PENDING: 'Pending',
  PASSED: 'Passed',
  REJECTED: 'Rejected',
  DRAFT: 'Draft',
};

export const GRADE_FILTER_OPTIONS: { value: QualityGrade | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All grades' },
  { value: 'A', label: 'Grade A' },
  { value: 'B', label: 'Grade B' },
  { value: 'C', label: 'Grade C' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'NOT_GRADED', label: 'Not graded' },
];

/** Draft is listed because drafts are shown in the table (see report: not in the wireframe's list). */
export const STATUS_FILTER_OPTIONS: { value: InspectionStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'PASSED', label: 'Passed' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'DRAFT', label: 'Draft' },
];

export const CHECKLIST_CRITERIA: { key: AssessmentCriterion; label: string }[] = [
  { key: 'CRACKS', label: 'Cracks' },
  { key: 'KNOTS', label: 'Knots' },
  { key: 'INSECT_DAMAGE', label: 'Insect damage' },
  { key: 'ROT_OR_DECAY', label: 'Rot or decay' },
  { key: 'SURFACE_DEFECTS', label: 'Surface defects' },
  { key: 'DIMENSIONAL_ACCURACY', label: 'Dimensional accuracy' },
  { key: 'OVERALL_CONDITION', label: 'Overall timber condition' },
];

export const ASSESSMENT_RESULT_OPTIONS: { value: AssessmentResult; label: string }[] = [
  { value: 'PASS', label: 'Pass' },
  { value: 'MINOR_DEFECT', label: 'Minor Defect' },
  { value: 'MAJOR_DEFECT', label: 'Major Defect' },
  { value: 'NOT_APPLICABLE', label: 'N/A' },
];

export const DEFECT_TYPE_OPTIONS: { value: DefectType; label: string }[] = [
  { value: 'NONE', label: 'No significant defect' },
  { value: 'CRACKS', label: 'Cracks' },
  { value: 'KNOTS', label: 'Knots' },
  { value: 'INSECT_DAMAGE', label: 'Insect damage' },
  { value: 'ROT_OR_DECAY', label: 'Rot or decay' },
  { value: 'SURFACE_DEFECTS', label: 'Surface defects' },
  { value: 'DIMENSIONAL', label: 'Dimensional defects' },
  { value: 'OTHER', label: 'Other' },
];

export const DEFECT_SEVERITY_OPTIONS: { value: DefectSeverity; label: string }[] = [
  { value: 'NONE', label: 'None' },
  { value: 'MINOR', label: 'Minor' },
  { value: 'MAJOR', label: 'Major' },
];

export const WIZARD_STEPS = [
  { step: 1, label: 'Information' },
  { step: 2, label: 'Assessment' },
  { step: 3, label: 'Defects & Result' },
] as const;

/** Evidence rules from the wireframe: PNG or JPG, up to 10 MB each. */
export const EVIDENCE_MAX_BYTES = 10 * 1024 * 1024;
export const EVIDENCE_ACCEPTED_TYPES = ['image/png', 'image/jpeg'] as const;

export const PAGE_SIZE_OPTIONS = [5, 10, 20] as const;
export const DEFAULT_PAGE_SIZE = 5;
