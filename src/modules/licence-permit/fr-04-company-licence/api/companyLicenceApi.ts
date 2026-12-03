import type {
  CompanyLicence,
  CompanyLicenceFormData,
  LicenceStatus,
} from "../types/companyLicence";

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