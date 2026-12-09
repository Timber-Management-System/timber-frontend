import { newEntryId } from '../api/device-store';
import type { OfflineEntry } from '../types/offline-capture.types';

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** What a form fills in; the rest (ID, time, status, size) is added here. */
export type NewEntryInput = DistributiveOmit<
  OfflineEntry,
  'id' | 'savedAt' | 'status' | 'attempts' | 'sizeBytes' | 'hasPhoto'
>;

export function makeEntry(input: NewEntryInput, photo: Blob | null): OfflineEntry {
  const entry = {
    ...input,
    id: newEntryId(),
    savedAt: new Date().toISOString(),
    status: 'PENDING',
    attempts: 0,
    hasPhoto: Boolean(photo),
    sizeBytes: 0,
  } as OfflineEntry;
  entry.sizeBytes = new Blob([JSON.stringify(entry)]).size + (photo?.size ?? 0);
  return entry;
}
