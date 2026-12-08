export type LicenceStatus =
  | "active"
  | "expiring-soon"
  | "expired";

export interface LicenceDocument {
  id: string;
  fileName: string;
  fileUrl: string;
}

export interface CompanyLicence {
  id: string;
  licenceNumber: string;
  licenceType: string;
  issuingAuthority: string;
  issueDate: string;
  expiryDate: string;
  status: LicenceStatus;
  documents: LicenceDocument[];
  remarks?: string;
}

export interface CompanyLicenceFormData {
  licenceNumber: string;
  licenceType: string;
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

