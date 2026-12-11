/**
 * FR-05 felling permits (S-02.1 register, S-02.3 new permit, S-18.3 amend quota).
 *
 * NOTE: the backend contract (docs/api/) is not published yet; these shapes are the frontend's
 * proposal. Permit numbers match the FR-06 / FR-08 sample permits (FP-2026-001 …). Volumes are m³.
 */
import type { VolumeMethod } from '../../../../business-rules/br-13-volume-method/index.ts';

/** Stored status. "Expiring" and "Quota used up" are worked out from dates and quota (see status.ts). */
export type PermitStatus = 'DRAFT' | 'PENDING' | 'ACTIVE' | 'SUSPENDED' | 'EXPIRED' | 'REJECTED';
export type QuotaType = 'VOLUME' | 'TREES';

export interface SpeciesQuota {
  species: string;
  quotaM3: number;
}

export interface QuotaAmendment {
  id: string;
  fromM3: number;
  toM3: number;
  effectiveFrom: string;
  authorityRef: string;
  reason: string;
  documentName?: string;
  by: string;
  at: string;
}

export interface FellingPermit {
  id: string;
  /** Permit number from the issuing authority, e.g. "FP-2026-001". */
  permitNo: string;
  licenceNo: string;
  issuedBy: string;
  /** "YYYY-MM-DD". */
  validFrom: string;
  validUntil: string;
  site: string;
  lots: string[];
  species: string[];
  quotaType: QuotaType;
  quotaM3: number;
  /** Number of trees, when the authority sets the quota in trees. */
  quotaTrees?: number;
  speciesQuotas: SpeciesQuota[];
  /** Approved felling against this permit (from FR-06 / FR-16). */
  usedM3: number;
  volumeMethod: VolumeMethod;
  status: PermitStatus;
  notes?: string;
  decisionReason?: string;
  amendments: QuotaAmendment[];
  createdBy: string;
  updatedAt: string;
}

export interface LicenceOption {
  licenceNo: string;
  holder: string;
  expiresOn: string;
}

export interface PermitFormOptions {
  licences: LicenceOption[];
  authorities: string[];
  sites: { name: string; lots: string[] }[];
  species: string[];
  /** BR-02: never selectable. */
  protectedSpecies: string[];
  /** BR-13: from master data, read-only here. */
  volumeMethod: VolumeMethod;
}

export interface FellingPermitInput {
  permitNo: string;
  licenceNo: string;
  issuedBy: string;
  validFrom: string;
  validUntil: string;
  site: string;
  lots: string[];
  species: string[];
  quotaType: QuotaType;
  quotaM3?: number;
  quotaTrees?: number;
  speciesQuotas: SpeciesQuota[];
  notes?: string;
}

export interface FellingPermitFormValues {
  permitNo: string;
  licenceNo: string;
  issuedBy: string;
  validFrom: string;
  validUntil: string;
  site: string;
  lots: string[];
  species: string[];
  quotaType: QuotaType;
  quotaM3: string;
  quotaTrees: string;
  /** Text per species, keyed by species name. */
  speciesQuotas: Record<string, string>;
  notes: string;
}

export interface AmendQuotaInput {
  newQuotaM3: number;
  effectiveFrom: string;
  authorityRef: string;
  reason: string;
  documentName?: string;
}

export type PermitDecision = 'ACTIVE' | 'REJECTED';
