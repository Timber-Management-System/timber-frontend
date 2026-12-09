/**
 * FR-19 calls to the server. Components never call these directly; hooks/useOfflineQueue.ts does.
 *
 * Every send carries the device entry ID, so the server can ignore a send it already received
 * (a connection that drops after the server saved the entry must not create the record twice).
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay } from '@/shared/lib/mock-store';

import type { ConflictResolution, OfflineEntry, SyncOutcome } from '../types/offline-capture.types';

import { mockReceive, mockResolve } from './mock-server';

/** TODO: confirm every path with the backend contract (docs/api/) before switching mock off. */
const ENDPOINTS = {
  entries: '/field-capture/entries',
  resolve: (id: string) => `/field-capture/entries/${encodeURIComponent(id)}/resolve`,
  notify: (id: string) => `/field-capture/entries/${encodeURIComponent(id)}/notify-compliance`,
};

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** What travels to the server: the entry without device-only bookkeeping. */
function payload(entry: OfflineEntry) {
  return {
    clientId: entry.id,
    kind: entry.kind,
    recordId: entry.recordId,
    siteId: entry.siteId,
    permitRef: entry.permitRef,
    savedAt: entry.savedAt,
    data: entry.data,
  };
}

export async function sendEntry(entry: OfflineEntry, photo: Blob | null): Promise<SyncOutcome> {
  if (!USE_MOCK_API) {
    // TODO: switch to a multipart upload if the backend prefers it for photos.
    const photoDataUrl = photo ? await blobToDataUrl(photo) : undefined;
    return api.post<SyncOutcome>(ENDPOINTS.entries, { ...payload(entry), photo: photoDataUrl });
  }
  await mockDelay(450);
  return mockReceive(entry);
}

export async function resolveConflict(entry: OfflineEntry, resolution: ConflictResolution): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post<void>(ENDPOINTS.resolve(entry.id), { resolution, data: entry.data });
    return;
  }
  await mockDelay();
  mockResolve(entry, resolution);
}

/** Tells the compliance officer about an entry held on the permit quota (BR-01, FR-56 notification). */
export async function notifyCompliance(entry: OfflineEntry): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post<void>(ENDPOINTS.notify(entry.id));
    return;
  }
  await mockDelay();
}
