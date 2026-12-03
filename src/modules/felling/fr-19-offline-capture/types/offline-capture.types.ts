/**
 * FR-19 Offline-capable field capture (wireframes S-03.4, S-04.1, S-04.7, S-04.8).
 *
 * Field staff save tree surveys, felling logs and log tags on the device without a connection.
 * Each one waits in the device queue and is sent to the server when the connection returns.
 * Field names are a proposal until the backend publishes its DTO in docs/api/.
 */

export const ENTRY_KINDS = ['TREE_SURVEY', 'FELLING_LOG', 'LOG_TAG'] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

/**
 * Where an entry is in its trip to the server.
 *   PENDING     saved on the device, not sent yet
 *   FAILED      the last send failed (network or server error); it is retried on the next sync
 *   CONFLICT    the server already has this record (e.g. the same log ID twice). Nothing is overwritten:
 *               someone decides "Keep mine" or "Keep server" (S-04.8)
 *   QUOTA_HOLD  the server re-checked the permit quota (BR-01) and holds the entry for the compliance officer
 *   SYNCED      the server accepted it; kept on the device for a few days for the "Synced today" count
 */
export const ENTRY_STATUSES = ['PENDING', 'FAILED', 'CONFLICT', 'QUOTA_HOLD', 'SYNCED'] as const;
export type EntryStatus = (typeof ENTRY_STATUSES)[number];

export interface GpsFix {
  lat: number;
  lng: number;
  /** Accuracy radius in metres. */
  accuracyM: number;
  capturedAt: string;
}

export interface TreeSurveyData {
  speciesCode: string;
  girthCm: number;
  heightM: number;
  /** Calculated on the device with the same formula as the server (BR-13), over bark (BR-15). */
  volumeM3: number;
  gps: GpsFix;
}

export interface FellingLogData {
  /** Tree the log was cut from (a surveyed tree ID). BR-03: every log stays linked to its tree. */
  treeId: string;
  speciesCode: string;
  lengthM: number;
  midGirthCm: number;
  volumeM3: number;
  gps: GpsFix | null;
}

export interface LogTagData {
  /** The code printed on the physical tag / QR label. */
  tagCode: string;
  treeId: string;
}

interface EntryBase {
  /** Device-generated unique ID; also sent to the server so a retried send is never saved twice. */
  id: string;
  /** What people see: TMP-0007 for a tree survey, the log ID (LG-0236) for logs and tags. */
  recordId: string;
  siteId: string;
  siteLabel: string;
  permitRef: string;
  savedAt: string;
  savedBy: string;
  status: EntryStatus;
  hasPhoto: boolean;
  /** Bytes used on the device (entry + photo), for "Storage used". */
  sizeBytes: number;
  attempts: number;
  lastErrorCode?: string;
  syncedAt?: string;
  /** Set when the server reports a conflict. */
  conflict?: ConflictInfo;
  /** Set when the server holds the entry on the permit quota (BR-01). */
  quota?: QuotaHoldInfo;
  /** "Review later" was chosen for a conflict: it stays on the device until someone decides. */
  reviewLater?: boolean;
  resolution?: ConflictResolution;
}

export type OfflineEntry =
  | (EntryBase & { kind: 'TREE_SURVEY'; data: TreeSurveyData })
  | (EntryBase & { kind: 'FELLING_LOG'; data: FellingLogData })
  | (EntryBase & { kind: 'LOG_TAG'; data: LogTagData });

export type EntryData = OfflineEntry['data'];

/** The server's copy of the same record, shown next to the device copy (S-04.8). */
export interface ConflictInfo {
  serverValues: Record<string, string | number>;
  serverSavedAt: string;
  serverSavedBy: string;
}

export interface QuotaHoldInfo {
  permitRef: string;
  entryVolumeM3: number;
  quotaLeftM3: number;
  /** When the compliance officer was told about the hold. */
  notifiedAt?: string;
  /** "Done" on the review screen after notifying: the hold is now the compliance officer's to decide. */
  acknowledgedAt?: string;
}

export type ConflictResolution = 'KEEP_DEVICE' | 'KEEP_SERVER';

/** What the server answers for one entry. */
export type SyncOutcome =
  | { result: 'SYNCED'; serverRef: string }
  | { result: 'CONFLICT'; conflict: ConflictInfo }
  | { result: 'QUOTA_HOLD'; quota: QuotaHoldInfo };

/** Summary of the last sync, shown on the review screen ("2 synced · 2 need review"). */
export interface SyncRun {
  finishedAt: string;
  total: number;
  synced: number;
  conflicts: number;
  quotaHolds: number;
  failed: number;
}

// ------------------------------------------------------------------ reference data (cached for offline)

export interface CaptureSite {
  id: string;
  label: string;
  permitRef: string;
}

export interface CaptureSpecies {
  code: string;
  /** English, Sinhala, Tamil names; an empty name falls back to English. */
  names: { en: string; si: string; ta: string };
  /** BR-02: a protected species can be surveyed but never felled. */
  protectedSpecies: boolean;
}

export interface PermitQuota {
  permitRef: string;
  quotaLeftM3: number;
}

/** Everything the forms need, saved on the device so they work without a connection. */
export interface ReferenceData {
  sites: CaptureSite[];
  species: CaptureSpecies[];
  quotas: PermitQuota[];
  fetchedAt: string;
}

// ------------------------------------------------------------------ form values (inputs hold text)

export interface TreeSurveyFormValues {
  siteId: string;
  speciesCode: string;
  girthCm: string;
  heightM: string;
}

export interface FellingLogFormValues {
  siteId: string;
  logId: string;
  treeId: string;
  speciesCode: string;
  lengthM: string;
  midGirthCm: string;
}

export interface LogTagFormValues {
  siteId: string;
  logId: string;
  tagCode: string;
  treeId: string;
}
