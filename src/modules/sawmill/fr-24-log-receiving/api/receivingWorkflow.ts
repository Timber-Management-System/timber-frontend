import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import type { ReceivingLog, ReceivingTrip } from '../types/live-receiving.types';
import { getReceiptNo } from '../types/log-receiving.types';
import { createLiveReceivingApi } from './liveReceivingApi';
import { logs } from './mockReceivingData';
import { getTrips, resetDemo, saveTrip, verifyLog } from './receivingApi';

const liveApi = createLiveReceivingApi(api);
export const isMockReceiving = USE_MOCK_API;

export async function loadTrips(): Promise<ReceivingTrip[]> {
  return isMockReceiving ? getTrips() : liveApi.dashboard();
}

export async function loadDetails(trip: ReceivingTrip): Promise<ReceivingTrip> {
  return isMockReceiving ? getTrips().find((row) => row.id === trip.id) ?? trip : liveApi.details(trip);
}

export async function loadById(id: string): Promise<ReceivingTrip | undefined> {
  const trip = (await loadTrips()).find((row) => row.id === id || String(row.live?.tripId) === id);
  return trip ? loadDetails(trip) : undefined;
}

export function resetReceivingDemo() {
  if (!isMockReceiving) throw new Error('Demo reset is unavailable in backend mode.');
  resetDemo();
}

export function receiptLabel(trip: ReceivingTrip) {
  return trip.live ? trip.receiptNo ?? '—' : getReceiptNo(trip);
}

export function scannedLogs(trip: ReceivingTrip): ReceivingLog[] {
  return trip.live ? trip.live.scanned : trip.received.flatMap((id) => logs[id] ? [logs[id]] : []);
}

export function expectedCount(trip: ReceivingTrip): number {
  return trip.live?.receipt?.logsExpected ?? trip.logIds.length;
}

export function verifiedCount(trip: ReceivingTrip): number {
  return trip.live?.receipt?.totalLogs ?? trip.received.length;
}

export function rejectedCount(trip: ReceivingTrip): number {
  return trip.live?.receipt?.logsRejected ?? trip.rejected.length;
}

export function totalVolume(trip: ReceivingTrip): number {
  return trip.live?.receipt?.totalM3 ?? scannedLogs(trip).reduce((sum, log) => sum + (log.volume ?? 0), 0);
}

export async function saveReceiptDetails(trip: ReceivingTrip, yardId?: number): Promise<ReceivingTrip> {
  if (!isMockReceiving) return liveApi.saveDetails(trip, yardId ?? 0);
  return saveTrip({ ...trip, receiptNo: getReceiptNo(trip), status: 'In Progress' });
}

export async function findReceivingLog(trip: ReceivingTrip, value: string): Promise<ReceivingLog> {
  if (!isMockReceiving) return liveApi.findLog(trip, value);
  const result = verifyLog(trip, value);
  if (!result.log) throw new Error(result.error);
  return result.log;
}

export async function addReceivingLog(
  trip: ReceivingTrip,
  log: ReceivingLog,
  rejected = false,
): Promise<ReceivingTrip> {
  if (!isMockReceiving) {
    if (rejected) throw new Error('Physical rejection is not implemented yet.');
    return liveApi.addLog(trip, log);
  }
  const result = verifyLog(trip, log.id);
  if (!result.log) throw new Error(result.error);
  const field = rejected ? 'rejected' : 'received';
  return saveTrip({
    ...trip,
    receiptNo: getReceiptNo(trip),
    [field]: [...trip[field], log.id],
    status: 'In Progress',
  });
}

export async function removeReceivingLog(trip: ReceivingTrip, log: ReceivingLog): Promise<ReceivingTrip> {
  if (!isMockReceiving) return liveApi.removeLog(trip, log);
  return saveTrip({
    ...trip,
    received: trip.received.filter((id) => id !== log.id),
    status: 'In Progress',
  });
}

export function completeMockReceipt(trip: ReceivingTrip): ReceivingTrip {
  if (!isMockReceiving) throw new Error('Mock completion is unavailable in backend mode.');
  if (trip.logIds.some((id) => !trip.received.includes(id) && !trip.rejected.includes(id))) {
    throw new Error('Some expected logs are still unverified.');
  }
  return saveTrip({ ...trip, receiptNo: getReceiptNo(trip), status: 'Completed' });
}

export async function confirmReceivingReceipt(trip: ReceivingTrip): Promise<ReceivingTrip> {
  return isMockReceiving ? completeMockReceipt(trip) : liveApi.confirmReceipt(trip);
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Unable to complete the request. Please try again.';
}
