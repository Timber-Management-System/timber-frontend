/**
 * The device queue: entries saved without a connection, kept in the browser's IndexedDB so they
 * survive a reload, a closed tab or a flat battery. Photos are stored as Blobs next to the entries.
 *
 * Components never use this directly: they go through hooks/useOfflineQueue.ts.
 * There are no libraries here on purpose (docs/decisions/): the IndexedDB calls are wrapped by hand.
 */
import type { OfflineEntry } from '../types/offline-capture.types';

const DB_NAME = `${process.env.NEXT_PUBLIC_OFFLINE_DB_NAME || 'tms-offline'}-field-capture`;
const DB_VERSION = 1;
const ENTRIES = 'entries';
const PHOTOS = 'photos';

/** Synced entries stay on the device this long, so "Synced today" and the review screen have data. */
const KEEP_SYNCED_DAYS = 7;

export class DeviceStorageError extends Error {
  constructor(public readonly code: 'STORAGE_UNAVAILABLE' | 'STORAGE_FULL' | 'STORAGE_FAILED') {
    super(code);
    this.name = 'DeviceStorageError';
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new DeviceStorageError('STORAGE_UNAVAILABLE'));
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(ENTRIES)) db.createObjectStore(ENTRIES, { keyPath: 'id' });
      if (!db.objectStoreNames.contains(PHOTOS)) db.createObjectStore(PHOTOS);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      dbPromise = null;
      reject(new DeviceStorageError('STORAGE_UNAVAILABLE'));
    };
  });
  return dbPromise;
}

function storageError(error: DOMException | null): DeviceStorageError {
  return new DeviceStorageError(error?.name === 'QuotaExceededError' ? 'STORAGE_FULL' : 'STORAGE_FAILED');
}

/** Runs one transaction and resolves when it has been written to disk. */
async function run<T>(
  stores: string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await openDb();
  return new Promise<T | undefined>((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const request = work(tx);
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onerror = () => reject(storageError(tx.error));
    tx.onabort = () => reject(storageError(tx.error));
  });
}

export async function listEntries(): Promise<OfflineEntry[]> {
  const rows = (await run<OfflineEntry[]>([ENTRIES], 'readonly', (tx) => tx.objectStore(ENTRIES).getAll())) ?? [];
  return rows.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** Saves the entry and, when given, its photo in one transaction: both are saved or neither is. */
export async function putEntry(entry: OfflineEntry, photo?: Blob | null): Promise<void> {
  await run([ENTRIES, PHOTOS], 'readwrite', (tx) => {
    tx.objectStore(ENTRIES).put(entry);
    if (photo) tx.objectStore(PHOTOS).put(photo, entry.id);
  });
}

export async function getPhoto(id: string): Promise<Blob | null> {
  const blob = await run<Blob | undefined>([PHOTOS], 'readonly', (tx) => tx.objectStore(PHOTOS).get(id));
  return blob ?? null;
}

/**
 * Removes entries from the device. Only for entries the server never received (discarded by the user)
 * or synced long ago: records on the server are never deleted (BR-09).
 */
export async function removeEntries(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await run([ENTRIES, PHOTOS], 'readwrite', (tx) => {
    for (const id of ids) {
      tx.objectStore(ENTRIES).delete(id);
      tx.objectStore(PHOTOS).delete(id);
    }
  });
}

/** Clears synced entries older than KEEP_SYNCED_DAYS. Their photos are already on the server. */
export async function purgeOldSynced(entries: OfflineEntry[], now = Date.now()): Promise<string[]> {
  const cutoff = now - KEEP_SYNCED_DAYS * 86_400_000;
  const old = entries
    .filter((e) => e.status === 'SYNCED' && e.syncedAt && Date.parse(e.syncedAt) < cutoff)
    .map((e) => e.id);
  await removeEntries(old);
  return old;
}

// ------------------------------------------------------------------ device IDs

const SEQ_KEY = 'tms-fr19:tree-seq';

/** Next temporary tree ID for this device (TMP-0007). The server gives the real ID when the entry syncs. */
export function nextTreeTempId(): string {
  let next = 1;
  try {
    next = Number(window.localStorage.getItem(SEQ_KEY) ?? '0') + 1;
    window.localStorage.setItem(SEQ_KEY, String(next));
  } catch {
    next = Math.floor(Date.now() / 1000) % 10_000;
  }
  return `TMP-${String(next).padStart(4, '0')}`;
}

/** Shows the next ID in the form without using it up. */
export function peekTreeTempId(): string {
  let current = 0;
  try {
    current = Number(window.localStorage.getItem(SEQ_KEY) ?? '0');
  } catch {
    // storage blocked: the saved entry still gets an ID from nextTreeTempId()
  }
  return `TMP-${String(current + 1).padStart(4, '0')}`;
}

export function newEntryId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
