/** FR-11 · Tree survey – data shapes shared by the api, schema and components. */

/** PENDING_APPROVAL → APPROVED / REJECTED by FR-12; PROTECTED is set by species (BR-02); FELLED by FR-16. */
export type TreeStatus = 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'PROTECTED' | 'FELLED';

export interface SurveyTree {
  id: string;
  /** Shown to users, e.g. "TREE-035". Given by the system. */
  treeId: string;
  /** FR-10 site/lot the tree stands in. */
  siteLotId: string;
  siteLot: string;
  species: string;
  /** Girth at breast height, cm. */
  girth: number;
  /** Height, m. */
  height: number;
  /** Estimated volume, m³ (calculated, BR-13). */
  volume: number;
  latitude: number;
  longitude: number;
  /** Photo file name. The file itself goes to POST /site-tree/trees/{id}/photo. */
  photo: string;
  notes: string;
  surveyedBy: string;
  /** ISO date-time. */
  surveyedAt: string;
  status: TreeStatus;
  /** Set by the backend: the species is protected (BR-02). */
  protectedSpecies?: boolean;
  /** Set by the backend once a photo file is uploaded (GET /site-tree/trees/{id}/photo). */
  photoFileId?: string;
  /** Optimistic lock: sent back on edit. */
  version?: number;
}

/** What the form sends; the rest is filled in by the system. */
export type SurveyTreeInput = Pick<
  SurveyTree,
  'siteLotId' | 'siteLot' | 'species' | 'girth' | 'height' | 'latitude' | 'longitude' | 'photo' | 'notes'
>;

export interface TreeSurveyFilters {
  siteLotId: string;
  species: string;
  status: TreeStatus | '';
  surveyedBy: string;
}

/** Form values are text while typing. */
export interface TreeFormValues {
  siteLotId: string;
  species: string;
  girth: string;
  height: string;
  latitude: string;
  longitude: string;
  photo: string;
  notes: string;
}
