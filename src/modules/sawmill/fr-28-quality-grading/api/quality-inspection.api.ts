/**
 * FR-28 data access – MOCK ONLY.
 *
 * Components and the hook never touch mock data directly; they call these functions. When the
 * backend contract for FR-28 exists (docs/api/), replace the mock branches with calls through
 * `@/shared/lib/api-client` and set USE_MOCK = false. No endpoint path is assumed here on purpose.
 *
 * Nothing is stored anywhere: "saving" only returns the record to the caller, which keeps it in
 * React state for the current session.
 */
import {
  INSPECTORS,
  MOCK_INSPECTIONS,
  PRODUCTION_BATCHES,
  STORAGE_LOCATIONS,
  TIMBER_SPECIES,
  TIMBER_TYPES,
} from '../data/mock-inspections';
import type { InspectionMasterData, InspectionRecord, InspectionStatus } from '../types';

const USE_MOCK = true; // TODO: set to false when the FR-28 backend endpoints are defined in docs/api/

/** Simulated network time so the "saving…" states are visible. Mock only. */
const MOCK_LATENCY_MS = 450;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function notConnected(): never {
  throw new Error(
    'FR-28 backend endpoints are not defined yet. Keep USE_MOCK = true until docs/api/ has the contract.',
  );
}

export async function listInspections(): Promise<InspectionRecord[]> {
  if (USE_MOCK) return MOCK_INSPECTIONS;
  return notConnected();
}

/** Select-box options for the wizard (inspectors, species, timber types, locations, batches to inspect). */
export async function getInspectionMasterData(): Promise<InspectionMasterData> {
  if (USE_MOCK) {
    return {
      inspectors: INSPECTORS,
      species: TIMBER_SPECIES,
      timberTypes: TIMBER_TYPES,
      storageLocations: STORAGE_LOCATIONS,
      batches: PRODUCTION_BATCHES,
    };
  }
  return notConnected();
}

/**
 * "Persists" an inspection and returns the stored record. For a draft the status must be DRAFT;
 * a submission must be PASSED or REJECTED.
 */
export async function saveInspection(
  record: InspectionRecord,
  intent: Extract<InspectionStatus, 'DRAFT' | 'PASSED' | 'REJECTED'>,
): Promise<InspectionRecord> {
  if (USE_MOCK) {
    await wait(MOCK_LATENCY_MS);
    return { ...record, status: intent };
  }
  return notConnected();
}
