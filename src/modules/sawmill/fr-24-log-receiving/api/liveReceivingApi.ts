import type { api } from '@/shared/lib/api-client';
import type {
  ReceiptDto,
  ReceiptLineDto,
  ReceivingLog,
  ReceivingTrip,
  TimberLogDto,
  TransportTripDto,
  TripLogDto,
  YardDto,
} from '../types/live-receiving.types';

const RECEIPTS = '/sawmill/log-receiving';
const TRIPS = '/transport/trips';
const LOGS = '/felling/logs';
const YARDS = '/inventory/stock-by-location/locations';
const ARRIVED = new Set(['DELIVERED', 'DISCREPANCY']);

type Client = Pick<typeof api, 'get' | 'list' | 'post' | 'put'>;

function nonBlank(value: string | null | undefined): string | undefined {
  return value?.trim() || undefined;
}

function ref(id: number | string | null | undefined, label: string): string {
  return id == null || String(id).trim() === '' ? '—' : `${label} #${id}`;
}

/** Page DTOs may encode database IDs as strings. Writes and joins must use numbers. */
function databaseId(value: number | string, label: string): number {
  const id = typeof value === 'number' ? value : /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isSafeInteger(id) || id <= 0) throw new Error(`Invalid ${label} database ID.`);
  return id;
}

function logLabel(log: TimberLogDto): string | undefined {
  return nonBlank(log.logId) ?? nonBlank(log.logNo);
}

export function receiptStatus(receipt?: ReceiptDto): ReceivingTrip['status'] {
  if (!receipt) return 'Pending';
  switch (receipt.status) {
    case 'PENDING': return 'Pending';
    case 'DRAFT': return receipt.totalLogs > 0 ? 'In Progress' : 'Pending';
    case 'IN_PROGRESS': return 'In Progress';
    case 'COMPLETED':
    case 'CONFIRMED': return 'Completed';
    default: throw new Error(`Unsupported receipt status: ${receipt.status}`);
  }
}

function tripView(
  trip: TransportTripDto,
  receipt: ReceiptDto | undefined,
  manifestIds: number[],
): ReceivingTrip {
  const tripId = databaseId(trip.id, 'trip');
  return {
    id: nonBlank(trip.tripCode) ?? nonBlank(trip.tripNo) ?? ref(tripId, 'Trip'),
    receiptNo: receipt?.receiptNo,
    origin: nonBlank(trip.originSite) ?? ref(trip.originSiteId, 'Site'),
    vehicle: nonBlank(trip.vehicleNo) ?? ref(trip.vehicleId, 'Vehicle'),
    driver: nonBlank(trip.driverName) ?? ref(trip.driverId, 'Driver'),
    date: trip.arrivedAt
      ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date(trip.arrivedAt))
      : '—',
    logIds: manifestIds.map(String),
    received: [],
    rejected: [],
    status: receiptStatus(receipt),
    live: {
      tripId,
      transportStatus: trip.status,
      receipt,
      manifestIds,
      scanned: [],
      yards: [],
      speciesNames: {},
      detailLoaded: false,
    },
  };
}

function requiredLive(trip: ReceivingTrip) {
  if (!trip.live) throw new Error('A live delivery is required.');
  return trip.live;
}

function optionalNumber(value?: number | null): number | undefined {
  return value == null || !Number.isFinite(value) ? undefined : value;
}

function assertEditable(trip: ReceivingTrip) {
  const live = requiredLive(trip);
  if (trip.status === 'Completed') throw new Error('Completed receipts cannot be edited.');
  if (!ARRIVED.has(live.transportStatus)) throw new Error('The delivery is not ready for receiving.');
  return live;
}

/** Registered detail is supplementary; receipt-line measurements remain authoritative. */
function makeLog(
  trip: ReceivingTrip,
  logId: number,
  registered?: TimberLogDto,
  treeId?: number | string | null,
  line?: ReceiptLineDto,
): ReceivingLog {
  const live = requiredLive(trip);
  const speciesId = registered?.speciesId;
  const length = line ? line.lengthM : registered?.length ?? registered?.lengthM;
  const diameter = optionalNumber(registered?.diameter);
  const girth = line ? line.girthCm : registered?.midGirthCm ??
    (diameter == null ? undefined : Math.round(Math.PI * diameter * 10) / 10);
  const volume = line ? line.volumeM3 : registered?.volumeM3;
  return {
    id: (registered && logLabel(registered)) ?? ref(logId, 'Log'),
    databaseId: logId,
    tripId: trip.id,
    treeId: treeId != null && String(treeId).trim() !== '' ? String(treeId) :
      ref(registered?.felledRecordId ?? registered?.felledTreeId, 'Felled record'),
    species: nonBlank(registered?.species) ?? (speciesId == null ? '—' : live.speciesNames[speciesId] || ref(speciesId, 'Species')),
    girthCm: optionalNumber(girth),
    length: optionalNumber(length),
    volume: optionalNumber(volume),
    lineId: line?.id,
    lineVersion: line?.version,
  };
}

export function createLiveReceivingApi(client: Client) {
  async function manifest(tripId: number): Promise<number[]> {
    const rows = await client.list<TripLogDto>(`${TRIPS}/${tripId}/logs`);
    return [...new Set(rows.map((row) => row.logId))];
  }

  async function optionalTree(log: TimberLogDto | undefined): Promise<number | string | undefined> {
    if (log?.treeId != null && String(log.treeId).trim() !== '') return log.treeId;
    const felledId = log?.felledRecordId ?? log?.felledTreeId;
    if (felledId == null || String(felledId).trim() === '') return undefined;
    try {
      return (await client.get<{ treeId?: number | string }>(`/felling/felled-trees/${felledId}`)).treeId;
    } catch {
      // The receipt remains usable if the optional reference is unavailable or restricted.
      return undefined;
    }
  }

  async function speciesNames(): Promise<Record<number, string>> {
    try {
      const rows = await client.list<{ id: number; nameEn: string }>('/master-data/species', { status: 'all' });
      return Object.fromEntries(rows.map((row) => [row.id, row.nameEn]));
    } catch {
      return {};
    }
  }

  async function readLine(trip: ReceivingTrip, line: ReceiptLineDto): Promise<ReceivingLog> {
    const registered = await client.get<TimberLogDto>(`${LOGS}/${line.logId}`).catch(() => undefined);
    return makeLog(trip, line.logId, registered, await optionalTree(registered), line);
  }

  async function dashboard(): Promise<ReceivingTrip[]> {
    const [trips, receipts] = await Promise.all([
      client.list<TransportTripDto>(TRIPS),
      client.list<ReceiptDto>(RECEIPTS),
    ]);
    const byTrip = new Map(receipts.map((receipt) => [receipt.tripId, receipt]));
    const existing = new Set(trips.map((trip) => databaseId(trip.id, 'trip')));
    // Do not silently lose a receipt if the trip is outside the list's page limit.
    for (const receipt of receipts) {
      if (!existing.has(receipt.tripId)) {
        trips.push(await client.get<TransportTripDto>(`${TRIPS}/${receipt.tripId}`));
        existing.add(receipt.tripId);
      }
    }
    const arrivals = trips.filter((trip) => ARRIVED.has(trip.status) || byTrip.has(databaseId(trip.id, 'trip')));
    const rows: ReceivingTrip[] = [];
    // Limit fan-out to six requests at a time for a busy yard.
    for (let index = 0; index < arrivals.length; index += 6) {
      const batch = arrivals.slice(index, index + 6);
      rows.push(...await Promise.all(batch.map(async (trip) => {
        const tripId = databaseId(trip.id, 'trip');
        const receipt = byTrip.get(tripId);
        const ids = receipt?.logsExpected != null ? [] : await manifest(tripId);
        return tripView(trip, receipt, ids);
      })));
    }
    return rows;
  }

  async function details(trip: ReceivingTrip): Promise<ReceivingTrip> {
    const live = requiredLive(trip);
    const [current, receipts, ids, names] = await Promise.all([
      client.get<TransportTripDto>(`${TRIPS}/${live.tripId}`),
      client.list<ReceiptDto>(RECEIPTS, { tripId: live.tripId }),
      manifest(live.tripId),
      speciesNames(),
    ]);
    // A type-safe join also guards against unexpected extra results from an older API.
    const match = receipts.find((row) => row.tripId === live.tripId);
    const receipt = match ? await client.get<ReceiptDto>(`${RECEIPTS}/${match.id}`) : undefined;
    const next = tripView(current, receipt, ids);
    const state = requiredLive(next);
    state.speciesNames = names;
    const [lines, yards] = await Promise.all([
      receipt ? client.list<ReceiptLineDto>(`${RECEIPTS}/${receipt.id}/lines`) : Promise.resolve([]),
      next.status === 'Completed' ? client.list<YardDto>(YARDS).catch(() => []) : client.list<YardDto>(YARDS),
    ]);
    state.yards = yards.filter((yard) => yard.active && yard.type === 'YARD');
    state.scanned = [];
    const active = lines.filter((line) => !line.voided);
    for (let index = 0; index < active.length; index += 6) {
      state.scanned.push(...await Promise.all(active.slice(index, index + 6).map((line) => readLine(next, line))));
    }
    state.detailLoaded = true;
    next.received = state.scanned.map((log) => String(log.databaseId));
    return next;
  }

  async function saveDetails(trip: ReceivingTrip, yardId: number): Promise<ReceivingTrip> {
    const live = assertEditable(trip);
    if (!Number.isSafeInteger(yardId) || yardId <= 0) throw new Error('Select a yard location.');
    const receipt = live.receipt;
    if (receipt?.yardLocationId === yardId) return trip;
    if (!live.yards.some((yard) => yard.id === yardId)) throw new Error('Select an active yard location.');

    if (receipt) {
      if (receipt.totalLogs > 0) throw new Error('Remove verified logs before changing the yard.');
      await client.put<ReceiptDto>(`${RECEIPTS}/${receipt.id}`, {
        yardLocationId: yardId,
        version: receipt.version,
      });
    } else {
      await client.post<ReceiptDto>(RECEIPTS, { tripId: live.tripId, yardLocationId: yardId });
    }
    return details(trip);
  }

  async function findLog(trip: ReceivingTrip, value: string): Promise<ReceivingLog> {
    const live = assertEditable(trip);
    if (!live.receipt) throw new Error('Save receipt details before adding logs.');
    const input = value.trim();
    if (!input) throw new Error('Enter a Log ID.');

    // FR-17 page DTOs label the log with logId; older DTOs call it logNo.
    // q is the API's search parameter. Match the code exactly, never a partial hit.
    const matches = (row: TimberLogDto) => logLabel(row)?.toUpperCase() === input.toUpperCase();
    let registered = (await client.list<TimberLogDto>(LOGS, { q: input })).find(matches);
    if (!registered && input !== input.toUpperCase()) {
      registered = (await client.list<TimberLogDto>(LOGS, { q: input.toUpperCase() })).find(matches);
    }
    if (!registered && /^\d+$/.test(input) && Number.isSafeInteger(Number(input)) && Number(input) > 0) {
      registered = await client.get<TimberLogDto>(`${LOGS}/${Number(input)}`);
    }
    if (!registered) throw new Error(`Log ${input} was not found.`);
    const id = databaseId(registered.id, 'log');
    if (!live.manifestIds.includes(id)) throw new Error('This log does not belong to the selected trip.');
    if (live.scanned.some((log) => log.databaseId === id)) throw new Error('This log has already been added.');
    if (!['ACTIVE', 'IN_TRANSIT'].includes(registered.status)) {
      throw new Error(`The log cannot be received in status ${registered.status}.`);
    }
    return makeLog(trip, id, registered, await optionalTree(registered));
  }

  async function addLog(trip: ReceivingTrip, log: ReceivingLog): Promise<ReceivingTrip> {
    const live = assertEditable(trip);
    if (!live.receipt || log.databaseId == null) throw new Error('Save the receipt and select a registered log.');
    // Do not send client measurements, status, or totals. FR-24 computes and validates them.
    await client.post<ReceiptLineDto>(`${RECEIPTS}/${live.receipt.id}/lines`, { logId: log.databaseId });
    return details(trip);
  }

  async function removeLog(trip: ReceivingTrip, log: ReceivingLog): Promise<ReceivingTrip> {
    const live = assertEditable(trip);
    if (!live.receipt || log.lineId == null || log.lineVersion == null) {
      throw new Error('The receipt line needs to be refreshed before removal.');
    }
    await client.post<ReceiptLineDto>(
      `${RECEIPTS}/${live.receipt.id}/lines/${log.lineId}/void`,
      { version: log.lineVersion },
    );
    return details(trip);
  }

  async function confirmReceipt(trip: ReceivingTrip): Promise<ReceivingTrip> {
    const live = assertEditable(trip);
    const receipt = live.receipt;
    if (!receipt) throw new Error('Save receipt details before confirming.');
    if (live.transportStatus !== 'DELIVERED') {
      throw new Error('Resolve the delivery discrepancy before confirming.');
    }
    const expected = live.manifestIds.length;
    if (!live.detailLoaded || expected === 0 || receipt.totalLogs !== expected ||
        (receipt.logsRejected ?? 0) !== 0 ||
        live.scanned.length !== expected) {
      throw new Error('Verify every expected log before confirming.');
    }
    await client.post<ReceiptDto>(`${RECEIPTS}/${receipt.id}/confirm`, { version: receipt.version });
    return details(trip);
  }

  return { dashboard, details, saveDetails, findLog, addLog, removeLog, confirmReceipt };
}
