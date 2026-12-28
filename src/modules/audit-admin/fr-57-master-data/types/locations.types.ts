/** FR-57 storage locations (S-12.9, S-18.22). FR-30 owns the table and its endpoints. */
export const LOCATION_TYPES = ['YARD', 'BAY', 'RACK', 'MILL', 'WAREHOUSE', 'RETURNS'] as const;

export interface StorageLocation {
  id: number;
  code: string;
  name: string;
  /** One of LOCATION_TYPES; older rows may hold something else. */
  type: string;
  parentId: number | null;
  capacityM3: number | null;
  /** Stock on hand here and in the places inside it. */
  inUseM3: number;
  active: boolean;
  version: number;
}

export interface LocationInput {
  code: string;
  name: string;
  type: string;
  parentId: number | null;
  capacityM3: number | null;
}

export type LocationFailure =
  'DUPLICATE_LOCATION_CODE' | 'LOCATION_IN_USE' | 'INVALID_PARENT' | 'VERSION_CONFLICT' | 'generic';
