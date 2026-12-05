'use client';

/**
 * One shared store for the FR-19 screens: the device queue, the reference data and the sync state.
 * Every screen reads the same copy, so a save on the capture screen shows up at once in the queue.
 *
 * Sync rules (wireframe "How sync works"):
 *  - Entries stay on the device and are sent when the connection returns (automatically, or "Sync now").
 *  - The same record entered twice is flagged for review (CONFLICT), never overwritten.
 *  - The permit quota is re-checked on the server when each entry syncs (BR-01).
 */
import { useEffect, useSyncExternalStore } from 'react';

import { ApiError } from '@/shared/lib/api-client';

import {
  DeviceStorageError,
  getPhoto,
  listEntries,
  purgeOldSynced,
  putEntry,
  removeEntries,
} from '../api/device-store';
import { readCachedReference, refreshReference } from '../api/reference.api';
import { notifyCompliance, resolveConflict, sendEntry } from '../api/sync.api';
import type {
  ConflictResolution,
  OfflineEntry,
  ReferenceData,
  SyncOutcome,
  SyncRun,
} from '../types/offline-capture.types';

export interface FieldCaptureState {
  entries: OfflineEntry[];
  loaded: boolean;
  /** Error code when the device storage cannot be opened (e.g. private browsing). */
  storageError: string | null;
  reference: ReferenceData | null;
  syncing: boolean;
  progress: { done: number; total: number } | null;
  lastRun: SyncRun | null;
}

const LAST_RUN_KEY = 'tms-fr19:last-sync';

const INITIAL: FieldCaptureState = {
  entries: [],
  loaded: false,
  storageError: null,
  reference: null,
  syncing: false,
  progress: null,
  lastRun: null,
};

let state = INITIAL;
const listeners = new Set<() => void>();

function set(patch: Partial<FieldCaptureState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

function replaceEntry(entry: OfflineEntry) {
  const exists = state.entries.some((e) => e.id === entry.id);
  set({ entries: exists ? state.entries.map((e) => (e.id === entry.id ? entry : e)) : [entry, ...state.entries] });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const isOnline = () => typeof navigator === 'undefined' || navigator.onLine;

function readLastRun(): SyncRun | null {
  try {
    const raw = window.localStorage.getItem(LAST_RUN_KEY);
    return raw ? (JSON.parse(raw) as SyncRun) : null;
  } catch {
    return null;
  }
}

function saveLastRun(run: SyncRun) {
  try {
    window.localStorage.setItem(LAST_RUN_KEY, JSON.stringify(run));
  } catch {
    // ignore: the summary is shown from memory
  }
}

function errorCode(error: unknown): string {
  if (error instanceof DeviceStorageError) return error.code;
  if (error instanceof ApiError) return error.status >= 500 ? 'SERVER_ERROR' : 'REJECTED';
  return 'NETWORK';
}

// ------------------------------------------------------------------ actions

let loading: Promise<void> | null = null;

/** Loads the queue from the device (once) and clears synced entries older than a week. */
function load(): Promise<void> {
  loading ??= (async () => {
    set({ reference: readCachedReference(), lastRun: readLastRun() });
    try {
      const entries = await listEntries();
      const removed = await purgeOldSynced(entries);
      set({ entries: entries.filter((e) => !removed.includes(e.id)), loaded: true });
    } catch (error) {
      set({ loaded: true, storageError: errorCode(error) });
    }
  })();
  return loading;
}

function applyOutcome(entry: OfflineEntry, outcome: SyncOutcome): OfflineEntry {
  const base = { ...entry, attempts: entry.attempts + 1, lastErrorCode: undefined };
  switch (outcome.result) {
    case 'SYNCED':
      return { ...base, status: 'SYNCED', syncedAt: new Date().toISOString() };
    case 'CONFLICT':
      return { ...base, status: 'CONFLICT', conflict: outcome.conflict };
    case 'QUOTA_HOLD':
      return { ...base, status: 'QUOTA_HOLD', quota: outcome.quota };
  }
}

/** Sends every waiting or failed entry, one at a time, then refreshes the reference data. */
async function syncNow(): Promise<void> {
  await load();
  if (state.syncing || !isOnline() || state.storageError) return;

  const due = state.entries.filter((e) => e.status === 'PENDING' || e.status === 'FAILED');
  set({ syncing: true, progress: due.length ? { done: 0, total: due.length } : null });
  const run: SyncRun = { finishedAt: '', total: due.length, synced: 0, conflicts: 0, quotaHolds: 0, failed: 0 };

  for (const [index, entry] of due.entries()) {
    let next: OfflineEntry;
    if (!isOnline()) {
      next = { ...entry, status: 'FAILED', lastErrorCode: 'NETWORK' };
    } else {
      try {
        const photo = entry.hasPhoto ? await getPhoto(entry.id) : null;
        next = applyOutcome(entry, await sendEntry(entry, photo));
      } catch (error) {
        next = { ...entry, status: 'FAILED', attempts: entry.attempts + 1, lastErrorCode: errorCode(error) };
      }
    }
    if (next.status === 'SYNCED') run.synced += 1;
    else if (next.status === 'CONFLICT') run.conflicts += 1;
    else if (next.status === 'QUOTA_HOLD') run.quotaHolds += 1;
    else run.failed += 1;

    try {
      await putEntry(next);
    } catch {
      // the server has it; the device copy is updated again on the next load
    }
    replaceEntry(next);
    set({ progress: { done: index + 1, total: due.length } });
  }

  let reference = state.reference;
  if (isOnline()) {
    try {
      reference = await refreshReference();
    } catch {
      // keep the copy already on the device
    }
  }

  if (due.length) {
    run.finishedAt = new Date().toISOString();
    saveLastRun(run);
    set({ lastRun: run });
  }
  set({ syncing: false, progress: null, reference });
}

/** Saves a new entry on the device; sends it straight away when there is a connection. */
async function saveEntry(entry: OfflineEntry, photo: Blob | null): Promise<void> {
  await load();
  await putEntry(entry, photo);
  replaceEntry(entry);
  if (isOnline()) void syncNow();
}

/** Removes entries the server never received. Anything already sent is never deleted (BR-09). */
async function discard(ids: string[]): Promise<void> {
  const allowed = state.entries
    .filter((e) => ids.includes(e.id) && (e.status === 'PENDING' || e.status === 'FAILED'))
    .map((e) => e.id);
  await removeEntries(allowed);
  set({ entries: state.entries.filter((e) => !allowed.includes(e.id)) });
}

async function resolve(entry: OfflineEntry, resolution: ConflictResolution): Promise<void> {
  await resolveConflict(entry, resolution);
  const next: OfflineEntry = {
    ...entry,
    status: 'SYNCED',
    resolution,
    reviewLater: false,
    syncedAt: new Date().toISOString(),
  };
  await putEntry(next);
  replaceEntry(next);
}

async function reviewLater(entry: OfflineEntry): Promise<void> {
  const next: OfflineEntry = { ...entry, reviewLater: true };
  await putEntry(next);
  replaceEntry(next);
}

async function notify(entry: OfflineEntry): Promise<void> {
  if (!entry.quota) return;
  await notifyCompliance(entry);
  const next: OfflineEntry = { ...entry, quota: { ...entry.quota, notifiedAt: new Date().toISOString() } };
  await putEntry(next);
  replaceEntry(next);
}

/** "Done": quota holds already sent to the compliance officer leave the field team's review list. */
async function acknowledgeNotified(): Promise<void> {
  const now = new Date().toISOString();
  for (const entry of state.entries) {
    if (entry.status !== 'QUOTA_HOLD' || !entry.quota?.notifiedAt || entry.quota.acknowledgedAt) continue;
    const next: OfflineEntry = { ...entry, quota: { ...entry.quota, acknowledgedAt: now } };
    await putEntry(next);
    replaceEntry(next);
  }
}

/** Downloads sites, species and quotas when online and nothing is cached yet. */
async function ensureReference(): Promise<void> {
  if (state.reference || !isOnline()) return;
  try {
    set({ reference: await refreshReference() });
  } catch {
    // shown as "no reference data" on the form
  }
}

export const fieldCaptureActions = {
  load,
  syncNow,
  saveEntry,
  discard,
  resolve,
  reviewLater,
  notify,
  acknowledgeNotified,
  /** The photo saved with an entry, or null. */
  photo: getPhoto,
};

// ------------------------------------------------------------------ hooks

export function useFieldCapture(): FieldCaptureState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => INITIAL,
  );
}

/**
 * Starts the device queue for the FR-19 screens: loads it, fetches reference data, and syncs
 * automatically when the connection comes back. Use it once, in the screen's shell.
 */
export function useFieldCaptureSync(): void {
  useEffect(() => {
    void load().then(async () => {
      await ensureReference();
      if (state.entries.some((e) => e.status === 'PENDING' || e.status === 'FAILED')) void syncNow();
    });
    const onOnline = () => void syncNow();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);
}

// ------------------------------------------------------------------ selectors

export const isWaiting = (e: OfflineEntry) => e.status === 'PENDING' || e.status === 'FAILED';
export const needsReview = (e: OfflineEntry) =>
  e.status === 'CONFLICT' || (e.status === 'QUOTA_HOLD' && !e.quota?.acknowledgedAt);

/** Entries still in the queue screen: everything the field team still has to wait for or decide. */
export const inQueue = (e: OfflineEntry) => isWaiting(e) || needsReview(e);

export function syncedToday(entries: OfflineEntry[], now = new Date()): number {
  const today = now.toDateString();
  return entries.filter((e) => e.status === 'SYNCED' && e.syncedAt && new Date(e.syncedAt).toDateString() === today)
    .length;
}

export function storageUsedBytes(entries: OfflineEntry[]): number {
  return entries.reduce((sum, e) => sum + e.sizeBytes, 0);
}
