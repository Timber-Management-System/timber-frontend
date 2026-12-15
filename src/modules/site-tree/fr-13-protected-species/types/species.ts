/**
 * FR-13 · Protected species – the master list BR-02 reads. PROTECTED can never be felled, RESTRICTED
 * only under a permit that names it. A species is never deleted (BR-09): it is DELISTED, and every
 * change keeps who, when and why.
 */
export type SpeciesStatus = 'PROTECTED' | 'RESTRICTED' | 'DELISTED';
export type SpeciesAuthority = 'FOREST' | 'WILDLIFE' | 'OTHER';

export interface SpeciesEvent {
  action: 'ADDED' | 'UPDATED';
  by: string;
  /** ISO date-time. */
  at: string;
  note: string;
  /** Status before → after, when it changed. */
  from?: SpeciesStatus;
  to?: SpeciesStatus;
}

export interface ProtectedSpecies {
  id: number;
  name: string;
  scientificName: string;
  status: SpeciesStatus;
  authority: SpeciesAuthority;
  /** Gazette / circular reference, e.g. "Forest Ordinance s.20". */
  reference: string;
  /** Surveyed trees of this species (FR-11), worked out when the list is read for the page. */
  treesFlagged: number;
  /** Date as YYYY-MM-DD. */
  updatedAt: string;
  updatedBy: string;
  history: SpeciesEvent[];
  /** Set by the backend: the master data species code. */
  code?: string;
  /** Set by the backend (optimistic lock). */
  version?: number;
}

/** What the add / edit form saves. */
export type SpeciesInput = Pick<ProtectedSpecies, 'name' | 'scientificName' | 'status' | 'authority' | 'reference'>;

/** Form fields are plain text until the form is checked. */
export interface SpeciesFormValues {
  name: string;
  scientificName: string;
  status: string;
  authority: string;
  reference: string;
  /** Why the change is made (required when editing). */
  reason: string;
}
