import type { Log, Trip } from './log-receiving.types';

/** FR-24 receipts and manifest lines use numeric database IDs. Other modules may serialize IDs as strings. */
export interface ReceiptDto {
  id: number;
  receiptNo: string;
  tripId: number;
  yardLocationId: number;
  totalLogs: number;
  totalM3: number;
  logsExpected?: number | null;
  logsRejected?: number | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'DRAFT' | 'CONFIRMED';
  version: number;
  receivedAt?: string;
}

export interface ReceiptLineDto {
  id: number;
  receiptId: number;
  logId: number;
  lengthM?: number | null;
  girthCm?: number | null;
  volumeM3?: number | null;
  voided: boolean;
  version: number;
}

export interface TransportTripDto {
  id: number | string;
  tripNo?: string;
  tripCode?: string;
  status: string;
  originSite?: string | null;
  originSiteId?: number | string | null;
  vehicleNo?: string | null;
  vehicleId?: number | string | null;
  driverName?: string | null;
  driverId?: number | string | null;
  arrivedAt?: string | null;
}

export interface TripLogDto {
  logId: number;
}

export interface TimberLogDto {
  id: number | string;
  logNo?: string;
  logId?: string;
  felledTreeId?: number | null;
  felledRecordId?: number | string | null;
  treeId?: number | string | null;
  speciesId?: number | null;
  species?: string | null;
  lengthM?: number | null;
  length?: number | null;
  midGirthCm?: number | null;
  diameter?: number | null;
  volumeM3?: number | null;
  status: string;
  stage?: string | null;
}

export interface YardDto {
  id: number;
  code: string;
  name: string;
  type: string;
  active: boolean;
}

export type ReceivingLog = Omit<Log, 'diameter' | 'length' | 'volume'> & {
  diameter?: number;
  girthCm?: number;
  length?: number;
  volume?: number;
  databaseId?: number;
  lineId?: number;
  lineVersion?: number;
};

export interface LiveReceiptState {
  tripId: number;
  transportStatus: string;
  receipt?: ReceiptDto;
  manifestIds: number[];
  scanned: ReceivingLog[];
  yards: YardDto[];
  speciesNames: Record<number, string>;
  detailLoaded: boolean;
}

/** UI-only aggregate. Existing FR-25 demo callers continue to use Trip unchanged. */
export type ReceivingTrip = Trip & {
  live?: LiveReceiptState;
};
