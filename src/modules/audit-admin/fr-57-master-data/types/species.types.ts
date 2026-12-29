/**
 * FR-57 Master data: species (S-22.1, S-22.2). Match the field names to the backend DTO (docs/api/)
 * once it exists; until then these follow the wireframe fields.
 */

/** Where a species is used. Shown on the detail page ("Used in") and when deactivating (BR-09). */
export interface SpeciesUsage {
  fellingPermits: number;
  surveyedTrees: number;
  logsInYard: number;
  stockItems: number;
  priceListLines: number;
}

export interface Species {
  /** The backend's id; sample species have none. */
  id?: number;
  /** Short unique code, e.g. 'TEK'. Never changes once created. */
  code: string;
  scientificName: string;
  nameEn: string;
  nameSi: string;
  nameTa: string;
  tradeGroup: string;
  /** Air-dry density in kg/m³ (used in weight calculations). */
  airDryDensity?: number;
  /** Typical minimum yield, in percent. */
  yieldTargetPct?: number;
  /** Grade names this species may be graded as (sawn timber grades of the master data list). */
  allowedGrades: string[];
  /** BR-02: a protected species can never be selected for felling. */
  protectedSpecies: boolean;
  specialPermit: boolean;
  legalReference?: string;
  /** Species are never deleted (BR-09): an unused-or-used species is deactivated instead. */
  active: boolean;
  deactivationReason?: string;
  updatedAt: string; // ISO date-time
  usage: SpeciesUsage;
}

/** What the add popup and the detail page send to the API. */
export interface SpeciesInput {
  code: string;
  scientificName: string;
  nameEn: string;
  nameSi: string;
  nameTa: string;
  tradeGroup: string;
  airDryDensity?: number;
  yieldTargetPct?: number;
  allowedGrades: string[];
  protectedSpecies: boolean;
  specialPermit: boolean;
  legalReference?: string;
}

/** Form values: inputs hold text, numbers are converted on save. */
export interface SpeciesFormValues {
  code: string;
  scientificName: string;
  nameEn: string;
  nameSi: string;
  nameTa: string;
  tradeGroup: string;
  airDryDensity: string;
  yieldTargetPct: string;
  allowedGrades: string[];
  protectedSpecies: boolean;
  specialPermit: boolean;
  legalReference: string;
}

export type SpeciesStatusFilter = 'all' | 'active' | 'inactive';
export type SpeciesProtectedFilter = 'all' | 'protected' | 'other';

export interface SpeciesFilters {
  search: string;
  status: SpeciesStatusFilter;
  protection: SpeciesProtectedFilter;
}

/** Hub card numbers for the Species card. */
export interface SpeciesSummary {
  total: number;
  protectedCount: number;
}

export type SpeciesErrorCode = 'DUPLICATE_CODE' | 'PROTECTED_BY_REGISTER' | 'NOT_FOUND' | 'UNKNOWN';
