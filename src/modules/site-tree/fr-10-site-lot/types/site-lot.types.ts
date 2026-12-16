/**
 * FR-10 · Sites and lots – types. One record is one lot of a site (wireframe S-03.1 "Site / Lot").
 * Same shape as the backend's SiteLotView (GET /site-tree/site-lots).
 */
export type OwnershipType = 'STATE' | 'PRIVATE' | 'LEASED';

/**
 * Worked out by the backend on every read: Active = surveyed and workable, QUOTA_USED = linked permit quota is
 * used up, SURVEY_PENDING = no trees yet, CLOSED = work on the lot is finished.
 */
export type SiteStatus = 'ACTIVE' | 'QUOTA_USED' | 'SURVEY_PENDING' | 'CLOSED';

export interface SiteLot {
  id: string;
  siteName: string;
  lotNumber: string;
  district: string;
  gnDivision: string;
  owner: string;
  ownershipType: OwnershipType;
  /** Hectares. */
  area: number;
  /** Linked felling permit reference, e.g. 'PER-010' (FR-05). */
  permit: string;
  accessNotes: string;
  latitude: number;
  longitude: number;
  status: SiteStatus;
  /** Trees surveyed on this lot (filled by FR-11 Tree survey). */
  treeCount: number;
  /** Set by the backend: the site's code (SITE-yyyy-nnnnnn). */
  siteCode?: string;
  /** Why the lot was closed. */
  closedReason?: string;
  /** Optimistic lock: sent back on edit so a save over someone else's change is refused. */
  version?: number;
}

/** What the register / edit form sends. Status and tree count are set by the system. */
export type SiteLotInput = Omit<SiteLot, 'id' | 'status' | 'treeCount' | 'siteCode' | 'closedReason' | 'version'>;

export interface SiteLotFilters {
  search: string;
  district: string;
  ownershipType: OwnershipType | '';
  permit: string;
}

/** Form values are kept as text so the inputs can be edited freely. */
export interface SiteLotFormValues {
  siteName: string;
  lotNumber: string;
  district: string;
  gnDivision: string;
  owner: string;
  ownershipType: OwnershipType;
  area: string;
  permit: string;
  accessNotes: string;
  latitude: string;
  longitude: string;
}
