/**
 * FR-05 felling permit API. Components call these functions, never fetch.
 *
 * Mock mode (NEXT_PUBLIC_USE_MOCK_API=true) keeps permits in the browser and enforces the same
 * rules the backend must (sequence diagram B "Record felling permit"):
 *   - the licence must be valid for the whole permit period (BR-06)
 *   - protected species can never be on a permit (BR-02)
 *   - quotas can be amended, never below what is already felled, and every change is logged (BR-09)
 * There is no delete (BR-09): permits are rejected, suspended or left to expire.
 */
import { getCompanyLicences } from '@/modules/licence-permit/fr-04-company-licence/api/companyLicenceApi';
import { checkNoProtectedSpecies } from '@/business-rules/br-02-protected-species';
import { checkDocumentNotExpired } from '@/business-rules/br-06-expired-licence-block';
import { checkAdjustmentReason } from '@/business-rules/br-09-no-delete-adjust-only';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type {
  AmendQuotaInput,
  FellingPermit,
  FellingPermitInput,
  PermitDecision,
  PermitFormOptions,
} from '../types/felling-permit.types';

const ENDPOINT = '/licence-permit/felling-permits'; // TODO: confirm with docs/api/ when published
const MOCK_KEY = 'fr05-felling-permits-v1';

/** Error codes the API answers with. Shown with t(`fellingPermit.errors.${code}`). */
export type PermitErrorCode =
  | 'LICENCE_EXPIRED'
  | 'LICENCE_ENDS_BEFORE_PERMIT'
  | 'SPECIES_PROTECTED'
  | 'DUPLICATE_PERMIT_NO'
  | 'QUOTA_BELOW_USED'
  | 'REASON_REQUIRED'
  | 'NOT_EDITABLE'
  | 'ALREADY_DECIDED'
  | 'NOT_FOUND';

export interface SaveOptions {
  draft: boolean;
}

const OPTIONS: PermitFormOptions = {
  licences: [], // filled from FR-04 company licences (licenceOptions below)
  authorities: ['Forest Department', 'Divisional Secretariat', 'State Timber Corporation'],
  sites: [
    { name: 'Ratnapura South Lot A', lots: ['Lot 1', 'Lot 2', 'Lot 3'] },
    { name: 'Kalutara Ridge Block 2', lots: ['Lot 1', 'Lot 2'] },
    { name: 'Kegalle Block B', lots: ['Lot 4', 'Lot 5', 'Lot 6'] },
    { name: 'Matara Lowland Reserve', lots: ['Lot 1'] },
    { name: 'Galle Forest Fringe', lots: ['Lot 2', 'Lot 3'] },
    { name: 'Badulla Hill Lot C', lots: ['Lot C'] },
  ],
  species: ['Teak', 'Mahogany', 'Jak', 'Hora', 'Nadun', 'Eucalyptus', 'Ebony', 'Na'],
  protectedSpecies: ['Ebony', 'Na'],
  volumeMethod: 'SMALIAN',
};

function seed(): FellingPermit[] {
  const year = new Date().getFullYear();
  const today = companyToday();
  const base = {
    issuedBy: 'Forest Department',
    quotaType: 'VOLUME' as const,
    volumeMethod: 'SMALIAN' as const,
    createdBy: 'Nimal Perera',
    amendments: [],
    updatedAt: `${today}T08:00:00+05:30`,
  };
  const permit = (
    p: Omit<FellingPermit, keyof typeof base | 'speciesQuotas'> & Partial<FellingPermit>,
  ): FellingPermit => ({
    ...base,
    speciesQuotas: p.species.length === 1 ? [{ species: p.species[0], quotaM3: p.quotaM3 }] : [],
    ...p,
  });
  return [
    permit({
      id: 'FP-2026-001',
      permitNo: 'FP-2026-001',
      licenceNo: 'LIC-2026-001',
      validFrom: `${year}-01-01`,
      validUntil: `${year}-12-31`,
      site: 'Ratnapura South Lot A',
      lots: ['Lot 1', 'Lot 2'],
      species: ['Teak'],
      quotaM3: 120,
      usedM3: 35.5,
      status: 'ACTIVE',
    }),
    permit({
      id: 'FP-2026-002',
      permitNo: 'FP-2026-002',
      licenceNo: 'LIC-2026-001',
      validFrom: `${year}-01-01`,
      validUntil: addDays(today, 21),
      site: 'Kalutara Ridge Block 2',
      lots: ['Lot 1'],
      species: ['Mahogany'],
      quotaM3: 90,
      usedM3: 38,
      status: 'ACTIVE',
    }),
    permit({
      id: 'FP-2026-003',
      permitNo: 'FP-2026-003',
      licenceNo: 'LIC-2026-002',
      validFrom: `${year}-01-01`,
      validUntil: `${year + 1}-03-31`,
      site: 'Kegalle Block B',
      lots: ['Lot 4', 'Lot 6'],
      species: ['Hora', 'Teak'],
      quotaM3: 65,
      usedM3: 26.8,
      status: 'ACTIVE',
      speciesQuotas: [
        { species: 'Hora', quotaM3: 40 },
        { species: 'Teak', quotaM3: 25 },
      ],
      amendments: [
        {
          id: 'am-1',
          fromM3: 50,
          toM3: 65,
          effectiveFrom: `${year}-06-01`,
          authorityRef: 'FD/2026/114',
          reason: 'Additional mature trees approved after re-survey.',
          by: 'Nimal Perera',
          at: `${year}-06-01T09:10:00+05:30`,
        },
      ],
    }),
    permit({
      id: 'FP-2026-004',
      permitNo: 'FP-2026-004',
      licenceNo: 'LIC-2026-003',
      validFrom: `${year}-01-01`,
      validUntil: `${year}-12-31`,
      site: 'Matara Lowland Reserve',
      lots: ['Lot 1'],
      species: ['Nadun'],
      quotaM3: 85,
      usedM3: 0,
      status: 'ACTIVE',
    }),
    permit({
      id: 'FP-2026-005',
      permitNo: 'FP-2026-005',
      licenceNo: 'LIC-2026-001',
      validFrom: `${year}-01-01`,
      validUntil: `${year}-12-31`,
      site: 'Galle Forest Fringe',
      lots: ['Lot 2'],
      species: ['Mahogany'],
      quotaM3: 40,
      usedM3: 40,
      status: 'ACTIVE',
    }),
    permit({
      id: 'FP-2026-006',
      permitNo: 'FP-2026-006',
      licenceNo: 'LIC-2026-002',
      validFrom: addDays(today, 7),
      validUntil: addDays(today, 372),
      site: 'Kegalle Block B',
      lots: ['Lot 5'],
      species: ['Teak'],
      quotaM3: 55,
      usedM3: 0,
      status: 'PENDING',
      notes: 'Waiting for the Forest Department stamp on the original.',
    }),
    permit({
      id: 'FP-2025-019',
      permitNo: 'FP-2025-019',
      licenceNo: 'LIC-2025-004',
      validFrom: `${year - 1}-01-01`,
      validUntil: `${year - 1}-12-31`,
      site: 'Badulla Hill Lot C',
      lots: ['Lot C'],
      species: ['Teak'],
      quotaM3: 55,
      usedM3: 22,
      status: 'EXPIRED',
    }),
  ];
}

const readPermits = () => readMock(MOCK_KEY, seed);
const writePermits = (permits: FellingPermit[]) => writeMock(MOCK_KEY, permits);
const now = () => new Date().toISOString();

export async function listFellingPermits(): Promise<FellingPermit[]> {
  if (!USE_MOCK_API) return api.get<FellingPermit[]>(ENDPOINT);
  await mockDelay();
  return readPermits();
}

/** Licences come from FR-04, so a permit can only be issued under a licence the company holds. */
async function licenceOptions(): Promise<PermitFormOptions['licences']> {
  const licences = await getCompanyLicences();
  return licences.map((l) => ({ licenceNo: l.licenceNumber, holder: l.issuingAuthority, expiresOn: l.expiryDate }));
}

export async function getPermitFormOptions(): Promise<PermitFormOptions> {
  if (!USE_MOCK_API) return api.get<PermitFormOptions>(`${ENDPOINT}/form-options`);
  return { ...OPTIONS, licences: await licenceOptions() };
}

export async function getFellingPermit(id: string): Promise<FellingPermit> {
  if (!USE_MOCK_API) return api.get<FellingPermit>(`${ENDPOINT}/${encodeURIComponent(id)}`);
  await mockDelay(200);
  const permit = readPermits().find((p) => p.id === id);
  if (!permit) throw new MockApiError('NOT_FOUND', 404);
  return permit;
}

/** The server-side checks of "Record felling permit" (diagram B). Drafts skip them until sent. */
function validateOnServer(
  input: FellingPermitInput,
  permits: FellingPermit[],
  licences: PermitFormOptions['licences'],
  selfId?: string,
) {
  if (permits.some((p) => p.id !== selfId && p.permitNo.toUpperCase() === input.permitNo.trim().toUpperCase())) {
    throw new MockApiError('DUPLICATE_PERMIT_NO', 409);
  }
  const licence = licences.find((l) => l.licenceNo === input.licenceNo);
  if (!licence) throw new MockApiError('LICENCE_EXPIRED', 422);
  if (
    !checkDocumentNotExpired({ documentRef: licence.licenceNo, expiresOn: licence.expiresOn, onDate: companyToday() })
      .ok
  ) {
    throw new MockApiError('LICENCE_EXPIRED', 422);
  }
  if (input.validUntil > licence.expiresOn) throw new MockApiError('LICENCE_ENDS_BEFORE_PERMIT', 422);
  if (!checkNoProtectedSpecies({ species: input.species, protectedSpecies: OPTIONS.protectedSpecies }).ok) {
    throw new MockApiError('SPECIES_PROTECTED', 422);
  }
}

function fromInput(input: FellingPermitInput) {
  return {
    ...input,
    permitNo: input.permitNo.trim().toUpperCase(),
    quotaM3: input.quotaM3 ?? 0,
  };
}

export async function createFellingPermit(input: FellingPermitInput, options: SaveOptions): Promise<FellingPermit> {
  if (!USE_MOCK_API) return api.post<FellingPermit>(ENDPOINT, { ...input, draft: options.draft });
  await mockDelay();
  const permits = readPermits();
  if (!options.draft) validateOnServer(input, permits, await licenceOptions());
  const permit: FellingPermit = {
    ...fromInput(input),
    id: input.permitNo.trim().toUpperCase() || `DRAFT-${Date.now()}`,
    usedM3: 0,
    volumeMethod: OPTIONS.volumeMethod,
    status: options.draft ? 'DRAFT' : 'PENDING',
    amendments: [],
    createdBy: 'You',
    updatedAt: now(),
  };
  writePermits([permit, ...permits]);
  return permit;
}

export async function updateFellingPermit(
  id: string,
  input: FellingPermitInput,
  options: SaveOptions,
): Promise<FellingPermit> {
  if (!USE_MOCK_API)
    return api.put<FellingPermit>(`${ENDPOINT}/${encodeURIComponent(id)}`, { ...input, draft: options.draft });
  await mockDelay();
  const permits = readPermits();
  const current = permits.find((p) => p.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  if (current.status !== 'DRAFT' && current.status !== 'PENDING') throw new MockApiError('NOT_EDITABLE', 409);
  if (options.draft && current.status !== 'DRAFT') throw new MockApiError('NOT_EDITABLE', 409);
  if (!options.draft) validateOnServer(input, permits, await licenceOptions(), id);
  const updated: FellingPermit = {
    ...current,
    ...fromInput(input),
    status: options.draft ? 'DRAFT' : 'PENDING',
    updatedAt: now(),
  };
  writePermits(permits.map((p) => (p.id === id ? updated : p)));
  return updated;
}

/** Approve (→ ACTIVE, quota set) or reject a pending permit. Needs the "A" permission. */
export async function decideFellingPermit(
  id: string,
  decision: PermitDecision,
  reason: string,
): Promise<FellingPermit> {
  if (!USE_MOCK_API) {
    return api.post<FellingPermit>(
      `${ENDPOINT}/${encodeURIComponent(id)}/${decision === 'ACTIVE' ? 'approve' : 'reject'}`,
      { reason },
    );
  }
  await mockDelay();
  return change(id, (p) => {
    if (p.status !== 'PENDING') throw new MockApiError('ALREADY_DECIDED', 409);
    return { ...p, status: decision, decisionReason: reason || undefined };
  });
}

/** S-18.3: amend the quota. Never below what is already felled; the change is logged (BR-09). */
export async function amendPermitQuota(id: string, input: AmendQuotaInput): Promise<FellingPermit> {
  if (!USE_MOCK_API) return api.post<FellingPermit>(`${ENDPOINT}/${encodeURIComponent(id)}/amendments`, input);
  await mockDelay();
  if (!checkAdjustmentReason(input.reason).ok) throw new MockApiError('REASON_REQUIRED', 422);
  return change(id, (p) => {
    if (p.status !== 'ACTIVE' && p.status !== 'SUSPENDED') throw new MockApiError('NOT_EDITABLE', 409);
    if (input.newQuotaM3 < p.usedM3) throw new MockApiError('QUOTA_BELOW_USED', 422);
    const amendment = {
      id: `am-${Date.now()}`,
      fromM3: p.quotaM3,
      toM3: input.newQuotaM3,
      effectiveFrom: input.effectiveFrom,
      authorityRef: input.authorityRef,
      reason: input.reason,
      documentName: input.documentName,
      by: 'You',
      at: now(),
    };
    // Per-species split no longer adds up after a total change: keep a single-species split in step.
    const speciesQuotas =
      p.speciesQuotas.length === 1 ? [{ ...p.speciesQuotas[0], quotaM3: input.newQuotaM3 }] : p.speciesQuotas;
    return { ...p, quotaM3: input.newQuotaM3, speciesQuotas, amendments: [amendment, ...p.amendments] };
  });
}

/** Suspend (blocks felling, BR-01/BR-06) or reinstate an active permit, with a logged reason. */
export async function setPermitSuspended(id: string, suspended: boolean, reason: string): Promise<FellingPermit> {
  if (!USE_MOCK_API) {
    return api.post<FellingPermit>(`${ENDPOINT}/${encodeURIComponent(id)}/${suspended ? 'suspend' : 'reinstate'}`, {
      reason,
    });
  }
  await mockDelay();
  return change(id, (p) => {
    if (suspended ? p.status !== 'ACTIVE' : p.status !== 'SUSPENDED') throw new MockApiError('NOT_EDITABLE', 409);
    return { ...p, status: suspended ? 'SUSPENDED' : 'ACTIVE', decisionReason: reason };
  });
}

function change(id: string, fn: (p: FellingPermit) => FellingPermit): FellingPermit {
  const permits = readPermits();
  const current = permits.find((p) => p.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  const updated = { ...fn(current), updatedAt: now() };
  writePermits(permits.map((p) => (p.id === id ? updated : p)));
  return updated;
}

/** i18n key for an API error (falls back to the generic save error). */
export function permitErrorKey(error: unknown): string {
  const code = error instanceof MockApiError ? error.code : (error as { body?: { code?: string } })?.body?.code;
  return code ? `fellingPermit.errors.${code}` : 'common.saveError';
}
