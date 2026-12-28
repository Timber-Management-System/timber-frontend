/** FR-57 grades (S-12.7) and the sawn timber grade rules (S-22.4). */
export const GRADE_APPLIES_TO = ['SAWN_TIMBER', 'RAW_LOGS'] as const;
export const ROT_LIMITS = ['NONE', 'SURFACE', 'ANY'] as const;

export interface Grade {
  id: number;
  code: string;
  name: string;
  appliesTo: (typeof GRADE_APPLIES_TO)[number];
  description?: string;
  /** From the approved grade rules; none for rejects and log grades. */
  priceFactor?: number;
  active: boolean;
  version: number;
}

export interface GradeInput {
  code: string;
  name: string;
  appliesTo: Grade['appliesTo'];
  description?: string;
  active?: boolean;
  version?: number;
}

/** A missing limit means "any"; 0 means "none". */
export interface GradeRule {
  grade: string;
  maxKnotsPerM?: number;
  maxKnotSizeMm?: number;
  maxSplitMm?: number;
  maxWanePct?: number;
  rotInsect: (typeof ROT_LIMITS)[number];
  maxMoisturePct?: number;
  priceFactor?: number;
}

export interface GradeRuleSet {
  id: number;
  rules: GradeRule[];
  submittedBy?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  /** True when the signed-in user submitted it, so cannot approve it (BR-07). */
  mine: boolean;
}

export interface GradeRules {
  current: GradeRuleSet;
  pending?: GradeRuleSet;
}

export type GradeFailure =
  'DUPLICATE_CODE' | 'VERSION_CONFLICT' | 'APPROVAL_PENDING' | 'GRADE_RULES' | 'INVALID_STATUS' | 'generic';
