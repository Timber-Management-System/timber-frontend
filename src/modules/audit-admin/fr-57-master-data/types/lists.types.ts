/** FR-57 units (S-12.8), standard sizes (S-22.5) and reason codes (S-22.6). Nothing is deleted (BR-09). */
export const UNIT_TYPES = ['VOLUME', 'LENGTH', 'COUNT'] as const;
export const SIZE_CATEGORIES = ['SAWN', 'BY_PRODUCT'] as const;
export const REASON_LISTS = ['STOCK_ADJUSTMENT', 'MACHINE_DOWNTIME', 'TREE_REJECTION', 'COMPLAINT', 'RETURN'] as const;

export type UnitType = (typeof UNIT_TYPES)[number];
export type ReasonList = (typeof REASON_LISTS)[number];

export interface Unit {
  id: number;
  code: string;
  name: string;
  symbol: string;
  unitType: UnitType;
  /** The symbol of the unit it is measured in (m³ or m); counted units have none. */
  baseSymbol?: string;
  factor?: number;
  defaultFor?: string;
  active: boolean;
  /** m³ and m: always active, factor 1. */
  base: boolean;
  version: number;
}

export interface UnitInput {
  code: string;
  name: string;
  symbol: string;
  unitType: UnitType;
  factor?: number;
  defaultFor?: string;
  active?: boolean;
  version?: number;
}

export interface ProductSize {
  id: number;
  code: string;
  product: string;
  category: (typeof SIZE_CATEGORIES)[number];
  /** Empty: every species. */
  speciesId?: number;
  species?: string;
  thicknessMm?: number;
  widthMm?: number;
  lengthMm?: number;
  volumeM3?: number;
  unitCode: string;
  unitSymbol: string;
  active: boolean;
  version: number;
}

export interface ProductSizeInput {
  code: string;
  product: string;
  category: ProductSize['category'];
  speciesId?: number;
  thicknessMm?: number;
  widthMm?: number;
  lengthMm?: number;
  unitCode: string;
  active?: boolean;
  version?: number;
}

export interface ReasonCode {
  id: number;
  list: ReasonList;
  code: string;
  reason: string;
  needsApproval: boolean;
  needsPhoto: boolean;
  /** Missing for lists whose records do not keep a code. */
  usedThisYear?: number;
  active: boolean;
  version: number;
}

export type ReasonCodeInput = Pick<ReasonCode, 'list' | 'code' | 'reason' | 'needsApproval' | 'needsPhoto'> & {
  active?: boolean;
  version?: number;
};

export type ListFailure = 'DUPLICATE_CODE' | 'VERSION_CONFLICT' | 'UNIT_IN_USE' | 'VALIDATION_FAILED' | 'generic';
