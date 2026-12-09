import { checkPermitQuota, remainingQuota, roundM3 } from '../../../../business-rules/br-01-permit-quota/index.ts';
import { checkDocumentNotExpired } from '../../../../business-rules/br-06-expired-licence-block/index.ts';
import type {
  FellingEntry,
  FellingEntryInput,
  QuotaApiFailure,
  QuotaPermit,
  RecordFellingResult,
} from '../types/quota.types.ts';

/**
 * EXECUTABLE SPEC of what the backend must do when a felling entry is submitted.
 *
 * Used ONLY by the mock API (NEXT_PUBLIC_USE_MOCK_API=true) and by the tests. With the real
 * backend none of this runs in the browser: the server does the same steps inside ONE database
 * transaction, with the permit row locked (SELECT ... FOR UPDATE) so two submissions can never
 * both spend the last of the quota:
 *
 *   1. Replay of the same Idempotency-Key  -> return the first result, save nothing.
 *   2. Permit exists and is ACTIVE.
 *   3. Felling date is inside the permit validity (BR-06).
 *   4. Stale-data check (permit version changed since the user looked) -> QUOTA_CHANGED.
 *   5. Quota check (BR-01): requested <= allocated - used, else reject (and log a BLOCKED entry).
 *   6. Insert the entry and increase used quota together, then bump the permit version.
 */
export interface QuotaServerState {
  permits: QuotaPermit[];
  entries: FellingEntry[];
  /** Idempotency-Key -> first result. */
  processed: Record<string, RecordFellingResult>;
}

export type RecordFellingOutcome =
  | { ok: true; state: QuotaServerState; result: RecordFellingResult }
  | { ok: false; state: QuotaServerState; error: QuotaApiFailure };

export function nextEntryReference(entries: FellingEntry[], year: number): string {
  const prefix = `FEL-${year}-`;
  const max = entries
    .filter((e) => e.reference.startsWith(prefix))
    .reduce((n, e) => Math.max(n, Number(e.reference.slice(prefix.length)) || 0), 0);
  return `${prefix}${String(max + 1).padStart(4, '0')}`;
}

export function recordFellingEntry(
  state: QuotaServerState,
  input: FellingEntryInput,
  context: { officer: string; now: Date; today: string },
): RecordFellingOutcome {
  const replay = state.processed[input.idempotencyKey];
  if (replay) return { ok: true, state, result: replay };

  const permit = state.permits.find((p) => p.id === input.permitId);
  const reject = (error: QuotaApiFailure): RecordFellingOutcome => ({ ok: false, state, error });

  if (!permit) return reject({ code: 'INVALID_INPUT', message: 'Permit not found.' });
  if (permit.status !== 'ACTIVE') {
    return reject({ code: 'PERMIT_NOT_ACTIVE', message: `Permit ${permit.reference} is not active.` });
  }
  if (!input.species || !permit.species.includes(input.species)) {
    return reject({ code: 'INVALID_INPUT', message: 'Species is not allowed on this permit.' });
  }
  if (!Number.isInteger(input.logCount) || input.logCount < 1) {
    return reject({ code: 'INVALID_INPUT', message: 'Log count must be a whole number of 1 or more.' });
  }
  if (input.fellingDate > context.today || input.fellingDate < permit.validFrom) {
    return reject({ code: 'INVALID_INPUT', message: 'Felling date is outside the permit validity.' });
  }
  const valid = checkDocumentNotExpired({
    documentRef: permit.reference,
    expiresOn: permit.validUntil,
    onDate: input.fellingDate,
  });
  if (!valid.ok) {
    return reject({ code: 'DOCUMENT_EXPIRED', message: `Permit ${permit.reference} had expired on that date.` });
  }

  if (permit.version !== input.expectedPermitVersion) {
    return reject({
      code: 'QUOTA_CHANGED',
      message: 'The quota changed while you were entering this record. Check the new balance and try again.',
      availableM3: Math.max(0, remainingQuota(permit.allocatedM3, permit.usedM3)),
    });
  }

  const quota = checkPermitQuota({
    allocatedM3: permit.allocatedM3,
    usedM3: permit.usedM3,
    requestedM3: input.volumeM3,
  });
  if (!quota.ok) {
    const available = Math.max(0, remainingQuota(permit.allocatedM3, permit.usedM3));
    if (quota.code === 'QUOTA_EXCEEDED' || quota.code === 'QUOTA_EXHAUSTED') {
      const message = `Exceeds available quota by ${roundM3(input.volumeM3 - available)} m³. Felling record cannot be submitted.`;
      const blocked: FellingEntry = {
        id: `fe-${state.entries.length + 1}-${input.idempotencyKey.slice(0, 8)}`,
        reference: nextEntryReference(state.entries, new Date(context.now).getUTCFullYear()),
        permitId: permit.id,
        fellingDate: input.fellingDate,
        siteName: permit.siteName,
        species: input.species,
        logCount: input.logCount,
        volumeM3: roundM3(input.volumeM3),
        remainingAfterM3: available,
        status: 'BLOCKED',
        blockedReason: message,
        blockedCode: quota.code,
        recordedBy: context.officer,
        recordedAt: context.now.toISOString(),
      };
      return {
        ok: false,
        state: { ...state, entries: [blocked, ...state.entries] },
        error: { code: quota.code, message, availableM3: available, requestedM3: roundM3(input.volumeM3) },
      };
    }
    return reject({ code: 'INVALID_INPUT', message: 'Invalid quantity.' });
  }

  const volume = roundM3(input.volumeM3);
  const updatedPermit: QuotaPermit = {
    ...permit,
    usedM3: roundM3(permit.usedM3 + volume),
    version: permit.version + 1,
  };
  const entry: FellingEntry = {
    id: `fe-${state.entries.length + 1}-${input.idempotencyKey.slice(0, 8)}`,
    reference: nextEntryReference(state.entries, context.now.getUTCFullYear()),
    permitId: permit.id,
    fellingDate: input.fellingDate,
    siteName: permit.siteName,
    species: input.species,
    logCount: input.logCount,
    volumeM3: volume,
    remainingAfterM3: remainingQuota(updatedPermit.allocatedM3, updatedPermit.usedM3),
    status: 'APPROVED',
    recordedBy: context.officer,
    recordedAt: context.now.toISOString(),
  };
  const result: RecordFellingResult = { entry, permit: updatedPermit };
  return {
    ok: true,
    result,
    state: {
      permits: state.permits.map((p) => (p.id === permit.id ? updatedPermit : p)),
      entries: [entry, ...state.entries],
      processed: { ...state.processed, [input.idempotencyKey]: result },
    },
  };
}
