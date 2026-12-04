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

export type InputLog = {
  logId: string;
  species: string;
  inputVolumeM3: number;
  method: VolumeMethod;
  barkBasis: BarkBasis;
};

export type ProductionOutput = {
  orderId: string;
  inputLog: InputLog;
  machineId: string;
  lines: OutputLine[];
  wastage: Record<WastageKey, WastageEntry>;
  status: OutputStatus;
};