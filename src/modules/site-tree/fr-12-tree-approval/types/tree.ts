export type TreeStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** Filter value "PROTECTED" shows trees of protected species. */
export type TreeStatusFilter = TreeStatus | 'PROTECTED' | '';

export interface TreeRecord {
  id: number;
  treeCode: string;
  species: string;
  lot: string;
  site: string;
  gps: string;
  girthCm: number;
  heightM: number;
  volumeM3: number;
  status: TreeStatus;
  surveyedBy: string;
  permitId: string;
  surveyComplete: boolean;
  hasPhotoAndGps: boolean;
  rejectReason?: string;
}

/** A record plus values worked out from the species list and the permit. */
export interface Tree extends TreeRecord {
  isProtected: boolean;
  permitValidUntil: string;
  quotaLeftM3: number;
}

export type ApprovalCheckKey =
  | 'notProtected'
  | 'validPermit'
  | 'quotaEnough'
  | 'surveyComplete'
  | 'photoGps';

export interface ApprovalCheck {
  key: ApprovalCheckKey;
  passed: boolean;
  /** Values for the translated text, e.g. { permit: 'PER-011' }. */
  values?: Record<string, string | number>;
}

export interface TreeFilters {
  lot: string;
  species: string;
  status: TreeStatusFilter;
  treeCode: string;
}