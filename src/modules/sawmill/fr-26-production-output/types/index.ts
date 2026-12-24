/** FR-26 · Production output – what a processing order (FR-25) produced from its logs (FR-24). */
export type BarkBasis = 'under-bark' | 'over-bark';
export type VolumeMethod = 'smalian' | 'huber';
export type OutputStatus = 'draft' | 'saved';

export type OutputLine = {
  id: string;
  species: string;
  grade: string;
  size: string;
  pieces: number;
  volumeM3: number;
};

export type WastageKey = 'sawdust' | 'slabsEdgings' | 'trimmings' | 'defects';

export type WastageEntry = {
  volumeM3: number;
  isByProduct: boolean;
};

/** The logs the order cut, read-only (FR-24 volumes). */
export type InputLog = {
  logIds: string[];
  species: string;
  inputVolumeM3: number;
  method: VolumeMethod;
  barkBasis: BarkBasis;
};

export type OutputEvent = {
  action: 'SAVED' | 'REOPENED';
  by: string;
  /** ISO date-time. */
  at: string;
  note: string;
};

export type ProductionOutput = {
  orderId: string;
  inputLog: InputLog;
  machineId: string;
  lines: OutputLine[];
  wastage: Record<WastageKey, WastageEntry>;
  status: OutputStatus;
  history: OutputEvent[];
};

/** A FR-25 order that has logs and can have its output recorded. */
export type OutputOrder = {
  orderId: string;
  /** The number people read, for example PO-2026-000001. */
  orderNo: string;
  date: string;
  location: string;
  operator: string;
  status: string;
  logIds: string[];
  species: string;
  inputVolumeM3: number;
};

/** A message key and its values, translated by the page. */
export type Message = { key: string; values?: Record<string, string | number> };
