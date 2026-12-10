export type PermitStatus =
  | "active"
  | "expiring-soon"
  | "expired";

export interface PermitDocument {
  id: string;
  fileName: string;
  fileUrl: string;
}

export interface PermitSpecies {
  speciesName: string;
  permittedVolume: number;
}

export interface FellingPermit {
  id: string;
  permitNumber: string;

  siteId: string;
  siteName: string;
  lotId?: string;

  species: PermitSpecies[];
  permittedVolume: number;

  issuingAuthority: string;

  issueDate: string;
  expiryDate: string;

  status: PermitStatus;

  documents: PermitDocument[];

  remarks?: string;
}

export interface FellingPermitFormData {
  permitNumber: string;

  siteId: string;
  siteName: string;
  lotId: string;

  species: PermitSpecies[];

  issuingAuthority: string;

  issueDate: string;
  expiryDate: string;

  remarks: string;
}

export interface PermitSummary {
  total: number;
  active: number;
  expiringSoon: number;
  expired: number;
}

export type PermitStatusFilter =
  | "all"
  | PermitStatus;