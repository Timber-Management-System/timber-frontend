/**
 * FR-14 · Replanting – one record per planting job on a lot: when, what, how many, by which team,
 * and how many seedlings are still alive at the last check. Never deleted (BR-09): a job that will
 * not happen is cancelled with a reason, and every change is kept in its history.
 */
export type ReplantingStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface ReplantingEvent {
  action: 'CREATED' | 'UPDATED' | 'CANCELLED';
  by: string;
  /** ISO date-time. */
  at: string;
  note: string;
}

export interface ReplantingRecord {
  id: string;
  /** Shown to users, e.g. "RP-2026-004". */
  recordId: string;
  /** "YYYY-MM-DD". Planned date while PLANNED, the day it was done afterwards. */
  plantingDate: string;
  /** FR-10 lot. */
  siteLotId: string;
  siteLot: string;
  species: string;
  /** Seedlings planted (or to plant, while planned). */
  treeCount: number;
  /** Alive at the last survival check; null until the first check. */
  survivingCount: number | null;
  /** "YYYY-MM-DD" of the last survival check. */
  lastCheckDate: string | null;
  /** FR-15 team. */
  teamId: string;
  teamName: string;
  supervisor: string;
  notes: string;
  status: ReplantingStatus;
  createdBy: string;
  createdAt: string;
  history: ReplantingEvent[];
  /** Why it was cancelled (CANCELLED only). */
  cancelReason?: string;
  /** Alive at the last check as a % of planted, worked out by the backend. */
  survivalPct?: number | null;
  /** Optimistic-lock version from the backend; sent back on update. */
  version?: number;
}

/** What the form sends; the rest is set by the system. */
export type ReplantingInput = Pick<
  ReplantingRecord,
  | 'plantingDate'
  | 'siteLotId'
  | 'siteLot'
  | 'species'
  | 'treeCount'
  | 'survivingCount'
  | 'lastCheckDate'
  | 'teamId'
  | 'teamName'
  | 'supervisor'
  | 'notes'
  | 'status'
>;

/** Form values are text while typing. */
export interface ReplantingFormValues {
  plantingDate: string;
  siteLotId: string;
  species: string;
  treeCount: string;
  survivingCount: string;
  lastCheckDate: string;
  teamId: string;
  supervisor: string;
  notes: string;
  status: ReplantingStatus | '';
  /** Why the record is changed (editing only). */
  reason: string;
}
