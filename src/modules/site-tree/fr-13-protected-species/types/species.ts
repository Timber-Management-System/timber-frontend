export type SpeciesStatus = 'PROTECTED' | 'RESTRICTED';
export type SpeciesAuthority = 'FOREST' | 'WILDLIFE' | 'OTHER';

export interface ProtectedSpecies {
  id: number;
  name: string;
  scientificName: string;
  status: SpeciesStatus;
  authority: SpeciesAuthority;
  treesFlagged: number;
  /** Date as YYYY-MM-DD. */
  updatedAt: string;
}

/** What the add / edit form saves. */
export type SpeciesInput = Pick<
  ProtectedSpecies,
  'name' | 'scientificName' | 'status' | 'authority'
>;

/** Form fields are plain text until the form is checked. */
export interface SpeciesFormValues {
  name: string;
  scientificName: string;
  status: string;
  authority: string;
}