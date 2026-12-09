/** FR-04 company licences (timber dealer, sawmill, transport, environmental …). */
export type LicenceStatus = 'active' | 'expiring-soon' | 'expired';

export const LICENCE_TYPES = ['TIMBER_DEALER', 'SAWMILL', 'TRANSPORT', 'ENVIRONMENTAL', 'TRADE'] as const;
export type LicenceType = (typeof LICENCE_TYPES)[number];

export interface LicenceDocument {
  id: string;
  fileName: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
}

/** BR-09: licences are never deleted or silently edited; every change is kept with its reason. */
export interface LicenceChange {
  at: string;
  by: string;
  kind: 'CREATED' | 'CORRECTED' | 'RENEWED' | 'DOCUMENT';
  reason?: string;
  changes?: { field: keyof CompanyLicenceFormData; from: string; to: string }[];
  fileName?: string;
}

export interface CompanyLicence {
  id: string;
  licenceNumber: string;
  licenceType: LicenceType;
  issuingAuthority: string;
  issueDate: string;
  expiryDate: string;
  status: LicenceStatus;
  /** Whole days from today to the expiry date (negative once expired). */
  daysLeft: number;
  documents: LicenceDocument[];
  remarks?: string;
  history: LicenceChange[];
  updatedAt: string;
}

export interface CompanyLicenceFormData {
  licenceNumber: string;
  licenceType: LicenceType | '';
  issuingAuthority: string;
  issueDate: string;
  expiryDate: string;
  remarks: string;
}

export interface LicenceSummary {
  total: number;
  active: number;
  expiringSoon: number;
  expired: number;
}
