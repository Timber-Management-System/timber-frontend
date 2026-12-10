import type {
  FellingPermit,
  FellingPermitFormData,
  PermitStatus,
  PermitDocument,
} from "../types/fellingPermit.ts";

import {
  calculateTotalVolume,
  normalizePermitNumber,
  validateFellingPermit,
} from "../schemas/fellingPermitValidation.ts";

import type {
  PermitValidationErrors,
} from "../schemas/fellingPermitValidation.ts";

// Structured validation error
export class FellingPermitValidationError extends Error {
  readonly errors: PermitValidationErrors;

  constructor(errors: PermitValidationErrors) {
    super("FELLING_PERMIT_VALIDATION_FAILED");

    this.name = "FellingPermitValidationError";
    this.errors = errors;
  }
}

// Maximum document size: 5 MB
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_FILE_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

// Calculate permit validity status
export function getPermitStatus(
  expiryDate: string
): PermitStatus {
  const today = new Date();

  const todayUTC = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const expiryUTC = Date.parse(
    `${expiryDate}T00:00:00Z`
  );

  if (!Number.isFinite(expiryUTC)) {
    throw new Error("Invalid permit expiry date.");
  }

  const remainingDays =
    (expiryUTC - todayUTC) / (1000 * 60 * 60 * 24);

  if (remainingDays < 0) {
    return "expired";
  }

  if (remainingDays <= 30) {
    return "expiring-soon";
  }

  return "active";
}

// Temporary sample permit records
let permits: FellingPermit[] = [
  {
    id: "permit-001",
    permitNumber: "FP-2026-001",
    siteId: "SITE-001",
    siteName: "Kurunegala Plantation",
    lotId: "LOT-001",

    species: [
      {
        speciesName: "Teak",
        permittedVolume: 25,
      },
      {
        speciesName: "Mahogany",
        permittedVolume: 15,
      },
    ],

    permittedVolume: 40,
    issuingAuthority: "Forest Department",
    issueDate: "2026-06-01",
    expiryDate: "2027-06-01",
    status: getPermitStatus("2027-06-01"),
    documents: [],
    remarks: "Approved plantation felling permit.",
  },

  {
    id: "permit-002",
    permitNumber: "FP-2026-002",
    siteId: "SITE-002",
    siteName: "Ratnapura Plantation",
    lotId: "LOT-002",

    species: [
      {
        speciesName: "Rubber",
        permittedVolume: 60,
      },
    ],

    permittedVolume: 60,
    issuingAuthority: "Forest Department",
    issueDate: "2026-07-15",
    expiryDate: "2027-07-15",
    status: getPermitStatus("2027-07-15"),
    documents: [],
    remarks: "Approved rubber timber harvesting.",
  },

  {
    id: "permit-003",
    permitNumber: "FP-2026-003",
    siteId: "SITE-003",
    siteName: "Kegalle Timber Site",
    lotId: "LOT-003",

    species: [
      {
        speciesName: "Jackwood",
        permittedVolume: 20,
      },
    ],

    permittedVolume: 20,
    issuingAuthority: "Forest Department",
    issueDate: "2026-06-20",
    expiryDate: "2026-12-20",
    status: getPermitStatus("2026-12-20"),
    documents: [],
    remarks: "Permit approaching expiry.",
  },

  {
    id: "permit-004",
    permitNumber: "FP-2026-004",
    siteId: "SITE-004",
    siteName: "Matale Timber Site",
    lotId: "LOT-004",

    species: [
      {
        speciesName: "Teak",
        permittedVolume: 35,
      },
    ],

    permittedVolume: 35,
    issuingAuthority: "Forest Department",
    issueDate: "2026-05-10",
    expiryDate: "2026-11-10",
    status: getPermitStatus("2026-11-10"),
    documents: [],
    remarks: "Permit validity has ended.",
  },
];

// Prepare validated and normalized form data
function preparePermitData(
  data: FellingPermitFormData,
  editingPermitId?: string
): FellingPermitFormData {
  const validation = validateFellingPermit(
    data,
    permits,
    editingPermitId
  );

  // Preserve individual validation translation keys
  if (!validation.isValid) {
    throw new FellingPermitValidationError(
      validation.errors
    );
  }

  return {
    ...data,

    permitNumber: normalizePermitNumber(
      data.permitNumber
    ),

    siteId: data.siteId.trim(),
    siteName: data.siteName.trim(),
    lotId: data.lotId.trim(),

    issuingAuthority:
      data.issuingAuthority.trim(),

    remarks: data.remarks.trim(),

    species: data.species.map((item) => ({
      speciesName: item.speciesName.trim(),
      permittedVolume: item.permittedVolume,
    })),
  };
}

// Return a copy with current validity status
function copyPermit(
  permit: FellingPermit
): FellingPermit {
  return {
    ...permit,

    status: getPermitStatus(
      permit.expiryDate
    ),

    species: permit.species.map((item) => ({
      ...item,
    })),

    documents: permit.documents.map((item) => ({
      ...item,
    })),
  };
}

// GET: Retrieve all felling permits
export async function getFellingPermits(): Promise<
  FellingPermit[]
> {
  return permits.map(copyPermit);
}

// GET: Retrieve permit by ID
export async function getFellingPermitById(
  id: string
): Promise<FellingPermit | undefined> {
  const permit = permits.find(
    (item) => item.id === id
  );

  return permit ? copyPermit(permit) : undefined;
}

// POST: Create new felling permit
export async function createFellingPermit(
  data: FellingPermitFormData
): Promise<FellingPermit> {
  const preparedData = preparePermitData(data);

  const newPermit: FellingPermit = {
    ...preparedData,

    id: crypto.randomUUID(),

    permittedVolume: calculateTotalVolume(
      preparedData.species
    ),

    status: getPermitStatus(
      preparedData.expiryDate
    ),

    documents: [],
  };

  permits = [...permits, newPermit];

  return copyPermit(newPermit);
}

// PUT: Update existing felling permit
export async function updateFellingPermit(
  id: string,
  data: FellingPermitFormData
): Promise<FellingPermit> {
  const existingPermit = permits.find(
    (item) => item.id === id
  );

  if (!existingPermit) {
    throw new Error("Felling permit not found.");
  }

  const preparedData = preparePermitData(
    data,
    id
  );

  const updatedPermit: FellingPermit = {
    ...existingPermit,
    ...preparedData,

    permittedVolume: calculateTotalVolume(
      preparedData.species
    ),

    status: getPermitStatus(
      preparedData.expiryDate
    ),
  };

  permits = permits.map((item) =>
    item.id === id ? updatedPermit : item
  );

  return copyPermit(updatedPermit);
}

// Upload supporting permit document
export async function uploadPermitDocument(
  permitId: string,
  file: File
): Promise<FellingPermit> {
  const existingPermit = permits.find(
    (item) => item.id === permitId
  );

  if (!existingPermit) {
    throw new Error("Felling permit not found.");
  }

  // Validate supported file types
  if (!ALLOWED_FILE_TYPES.includes(file.type)) {
    throw new Error(
      "fr05.documents.invalidType"
    );
  }

  // Prevent empty files
  if (file.size === 0) {
    throw new Error(
      "fr05.documents.emptyFile"
    );
  }

  // Validate maximum file size
  if (file.size > MAX_FILE_SIZE) {
    throw new Error(
      "fr05.documents.fileTooLarge"
    );
  }

  const newDocument: PermitDocument = {
    id: crypto.randomUUID(),
    fileName: file.name,
    fileUrl: URL.createObjectURL(file),
  };

  const updatedPermit: FellingPermit = {
    ...existingPermit,

    documents: [
      ...existingPermit.documents,
      newDocument,
    ],
  };

  permits = permits.map((item) =>
    item.id === permitId ? updatedPermit : item
  );

  return copyPermit(updatedPermit);
}
