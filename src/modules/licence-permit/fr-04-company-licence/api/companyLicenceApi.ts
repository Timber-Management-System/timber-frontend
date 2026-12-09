
import type {
  CompanyLicence,
  CompanyLicenceFormData,
  LicenceDocument,
  LicenceStatus,
} from "../types/companyLicence";

// Document validation settings
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

// Calculate licence status based on expiry date
export function getLicenceStatus(
  expiryDate: string
): LicenceStatus {

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiry = new Date(`${expiryDate}T00:00:00`);

  const remainingDays = Math.ceil(
    (expiry.getTime() - today.getTime()) /
      (1000 * 60 * 60 * 24)
  );

  if (remainingDays < 0) {
    return "expired";
  }

  if (remainingDays <= 30) {
    return "expiring-soon";
  }

  return "active";
}

// Sample licence records
let licences: CompanyLicence[] = [
  {
    id: "1",
    licenceNumber: "LIC-2026-001",
    licenceType: "Timber Business Licence",
    issuingAuthority: "Forest Department",
    issueDate: "2026-01-01",
    expiryDate: "2027-01-01",
    status: "active",
    documents: [],
    remarks: "Annual business licence",
  },
  {
    id: "2",
    licenceNumber: "LIC-2026-002",
    licenceType: "Trade Licence",
    issuingAuthority: "Local Authority",
    issueDate: "2026-01-15",
    expiryDate: "2027-01-15",
    status: "active",
    documents: [],
    remarks: "Company trade licence",
  },
  {
    id: "3",
    licenceNumber: "LIC-2026-003",
    licenceType: "Environmental Licence",
    issuingAuthority: "Central Environmental Authority",
    issueDate: "2025-12-20",
    expiryDate: "2026-12-20",
    status: "expiring-soon",
    documents: [],
    remarks: "Renewal required soon",
  },
  {
    id: "4",
    licenceNumber: "LIC-2025-004",
    licenceType: "Timber Business Licence",
    issuingAuthority: "Forest Department",
    issueDate: "2025-11-10",
    expiryDate: "2026-11-10",
    status: "expired",
    documents: [],
    remarks: "Licence has expired",
  },
];

// Get all company licences
export async function getCompanyLicences():
  Promise<CompanyLicence[]> {

  return licences.map((licence) => ({
    ...licence,
    status: getLicenceStatus(licence.expiryDate),
  }));
}

// Get a single licence
export async function getCompanyLicenceById(
  id: string
): Promise<CompanyLicence | undefined> {

  const licence = licences.find(
    (item) => item.id === id
  );

  if (!licence) {
    return undefined;
  }

  return {
    ...licence,
    status: getLicenceStatus(licence.expiryDate),
  };
}

// Create a new licence
export async function createCompanyLicence(
  data: CompanyLicenceFormData
): Promise<CompanyLicence> {

  const newLicence: CompanyLicence = {
    ...data,
    id: crypto.randomUUID(),
    status: getLicenceStatus(data.expiryDate),
    documents: [],
  };

  licences = [...licences, newLicence];

  return newLicence;
}

// Update an existing licence
export async function updateCompanyLicence(
  id: string,
  data: CompanyLicenceFormData
): Promise<CompanyLicence> {

  const existingLicence = licences.find(
    (licence) => licence.id === id
  );

  if (!existingLicence) {
    throw new Error("Company licence not found");
  }

  const updatedLicence: CompanyLicence = {
    ...existingLicence,
    ...data,
    status: getLicenceStatus(data.expiryDate),
  };

  licences = licences.map((licence) =>
    licence.id === id ? updatedLicence : licence
  );

  return updatedLicence;
}

// ==========================================
// SUPPORTING DOCUMENT MANAGEMENT
// ==========================================

// Validate supporting document
export function validateLicenceDocument(
  file: File
): void {

  if (!ALLOWED_FILE_TYPES.includes(file.type)) {
    throw new Error(
      "Only PDF, JPG, JPEG and PNG files are allowed."
    );
  }

  if (file.size === 0) {
    throw new Error(
      "The selected file is empty."
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      "File size must not exceed 5 MB."
    );
  }
}

// Upload a supporting document
export async function uploadLicenceDocument(
  licenceId: string,
  file: File
): Promise<CompanyLicence> {

  // Validate selected file
  validateLicenceDocument(file);

  // Find the company licence
  const existingLicence = licences.find(
    (licence) => licence.id === licenceId
  );

  if (!existingLicence) {
    throw new Error("Company licence not found");
  }

  // Create a new document record
  const newDocument: LicenceDocument = {
    id: crypto.randomUUID(),
    fileName: file.name,
    fileUrl: URL.createObjectURL(file),
  };

  // Attach document to the existing licence
  const updatedLicence: CompanyLicence = {
    ...existingLicence,

    documents: [
      ...existingLicence.documents,
      newDocument,
    ],

    status: getLicenceStatus(
      existingLicence.expiryDate
    ),
  };

  // Update mock licence records
  licences = licences.map((licence) =>
    licence.id === licenceId
      ? updatedLicence
      : licence
  );

  return updatedLicence;
}

// Get all documents belonging to a licence
export async function getLicenceDocuments(
  licenceId: string
): Promise<LicenceDocument[]> {

  const licence = licences.find(
    (item) => item.id === licenceId
  );

  if (!licence) {
    throw new Error("Company licence not found");
  }

  return [...licence.documents];
}

// Get a specific supporting document
export async function getLicenceDocumentById(
  licenceId: string,
  documentId: string
): Promise<LicenceDocument | undefined> {

  const licence = licences.find(
    (item) => item.id === licenceId
  );

  if (!licence) {
    throw new Error("Company licence not found");
  }

  return licence.documents.find(
    (document) => document.id === documentId
  );
}
