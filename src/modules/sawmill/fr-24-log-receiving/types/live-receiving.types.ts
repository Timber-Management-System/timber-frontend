import type { Log, Trip } from './log-receiving.types';

/** The API uses numeric database IDs; the mock data keeps the original display IDs. */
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
  id: number;
  tripNo: string;
  status: string;
  originSiteId?: number | null;
  vehicleId?: number | null;
  driverId?: number | null;
  arrivedAt?: string | null;
}

export interface TripLogDto {
  logId: number;
}

export interface TimberLogDto {
  id: number;
  logNo: string;
  felledTreeId?: number | null;
  speciesId?: number | null;
  lengthM?: number | null;
  midGirthCm?: number | null;
  volumeM3?: number | null;
  status: string;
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
