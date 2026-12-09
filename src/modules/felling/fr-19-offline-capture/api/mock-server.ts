/**
 * Mock of the server side of FR-19 sync (NEXT_PUBLIC_USE_MOCK_API=true). It answers the way the
 * backend should: idempotent by entry ID, a conflict when a log ID already exists (never an overwrite),
 * and a permit quota re-check (BR-01) that holds felling logs over the quota for the compliance officer.
 *
 * Sample data for the demo: log LG-0231 already exists on the server (so saving it again gives a conflict),
 * and permit PER-010 has only 8 m³ left (so a big felling log is held on the quota).
 */
import { readMock, writeMock } from '@/shared/lib/mock-store';

import type { ConflictResolution, OfflineEntry, QuotaHoldInfo, SyncOutcome } from '../types/offline-capture.types';

interface ServerLog {
  treeId: string;
  speciesCode: string;
  lengthM: number;
  midGirthCm: number;
  volumeM3: number;
  savedAt: string;
  savedBy: string;
}

interface ServerTag {
  tagCode: string;
  treeId: string;
  savedAt: string;
  savedBy: string;
}

interface ServerState {
  logs: Record<string, ServerLog>;
  tags: Record<string, ServerTag>;
  quotas: Record<string, number>;
  treeSeq: number;
  /** Outcome per entry ID, so a send that is retried after a dropped connection is not saved twice. */
  received: Record<string, SyncOutcome>;
}

const KEY = 'fr19-server';
const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();

function seed(): ServerState {
  return {
    logs: {
      'LG-0231': {
        treeId: 'TRE-0412',
        speciesCode: 'TEK',
        lengthM: 4.2,
        midGirthCm: 140,
        volumeM3: 0.655,
        savedAt: hoursAgo(20),
        savedBy: 'Kasun Silva',
      },
    },
    tags: {
      'LG-0231': { tagCode: 'QR-000231', treeId: 'TRE-0412', savedAt: hoursAgo(20), savedBy: 'Kasun Silva' },
    },
    quotas: { 'PER-010': 8, 'PER-011': 45, 'PER-012': 120, 'PER-013': 30 },
    treeSeq: 1240,
    received: {},
  };
}

const read = () => readMock(KEY, seed);
const write = (state: ServerState) => writeMock(KEY, state);

export function mockQuotas(): Record<string, number> {
  return read().quotas;
}

function logValues(log: { lengthM: number; midGirthCm: number; treeId: string }) {
  return { lengthM: log.lengthM, midGirthCm: log.midGirthCm, treeId: log.treeId };
}

function accept(state: ServerState, entry: OfflineEntry): SyncOutcome {
  switch (entry.kind) {
    case 'TREE_SURVEY': {
      state.treeSeq += 1;
      return { result: 'SYNCED', serverRef: `TRE-${String(state.treeSeq).padStart(4, '0')}` };
    }
    case 'FELLING_LOG': {
      const { data } = entry;
      state.logs[entry.recordId] = { ...data, savedAt: entry.savedAt, savedBy: entry.savedBy };
      state.quotas[entry.permitRef] = Math.max(
        0,
        Math.round(((state.quotas[entry.permitRef] ?? 0) - data.volumeM3) * 1000) / 1000,
      );
      return { result: 'SYNCED', serverRef: entry.recordId };
    }
    case 'LOG_TAG': {
      state.tags[entry.recordId] = { ...entry.data, savedAt: entry.savedAt, savedBy: entry.savedBy };
      return { result: 'SYNCED', serverRef: entry.recordId };
    }
  }
}

export function mockReceive(entry: OfflineEntry): SyncOutcome {
  const state = read();
  const earlier = state.received[entry.id];
  if (earlier) return earlier;

  let outcome: SyncOutcome;
  if (entry.kind === 'FELLING_LOG' && state.logs[entry.recordId]) {
    const server = state.logs[entry.recordId];
    outcome = {
      result: 'CONFLICT',
      conflict: { serverValues: logValues(server), serverSavedAt: server.savedAt, serverSavedBy: server.savedBy },
    };
  } else if (entry.kind === 'LOG_TAG' && state.tags[entry.recordId]) {
    const server = state.tags[entry.recordId];
    outcome = {
      result: 'CONFLICT',
      conflict: {
        serverValues: { tagCode: server.tagCode, treeId: server.treeId },
        serverSavedAt: server.savedAt,
        serverSavedBy: server.savedBy,
      },
    };
  } else if (entry.kind === 'FELLING_LOG' && entry.data.volumeM3 > (state.quotas[entry.permitRef] ?? 0)) {
    const quota: QuotaHoldInfo = {
      permitRef: entry.permitRef,
      entryVolumeM3: entry.data.volumeM3,
      quotaLeftM3: state.quotas[entry.permitRef] ?? 0,
    };
    outcome = { result: 'QUOTA_HOLD', quota };
  } else {
    outcome = accept(state, entry);
  }

  state.received[entry.id] = outcome;
  write(state);
  return outcome;
}

/**
 * "Keep mine" replaces the server copy with the device copy; the backend logs it as an adjustment (BR-09).
 * "Keep server" leaves the server copy as it is and drops the device copy.
 */
export function mockResolve(entry: OfflineEntry, resolution: ConflictResolution): string {
  const state = read();
  if (resolution === 'KEEP_DEVICE') {
    if (entry.kind === 'FELLING_LOG') {
      state.logs[entry.recordId] = { ...entry.data, savedAt: entry.savedAt, savedBy: entry.savedBy };
    } else if (entry.kind === 'LOG_TAG') {
      state.tags[entry.recordId] = { ...entry.data, savedAt: entry.savedAt, savedBy: entry.savedBy };
    }
  }
  state.received[entry.id] = { result: 'SYNCED', serverRef: entry.recordId };
  write(state);
  return entry.recordId;
}
