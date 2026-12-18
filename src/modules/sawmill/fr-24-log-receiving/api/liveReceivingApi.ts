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

function ref(id: number | null | undefined, label: string): string {
  return id == null ? '—' : `${label} #${id}`;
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
  return {
    id: trip.tripNo,
    receiptNo: receipt?.receiptNo,
    origin: ref(trip.originSiteId, 'Site'),
    vehicle: ref(trip.vehicleId, 'Vehicle'),
    driver: ref(trip.driverId, 'Driver'),
    date: trip.arrivedAt
      ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date(trip.arrivedAt))
      : '—',
    logIds: manifestIds.map(String),
    received: [],
    rejected: [],
    status: receiptStatus(receipt),
    live: {
      tripId: trip.id,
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
  treeId?: number | null,
  line?: ReceiptLineDto,
): ReceivingLog {
  const live = requiredLive(trip);
  const speciesId = registered?.speciesId;
  const length = line ? line.lengthM : registered?.lengthM;
  const girth = line ? line.girthCm : registered?.midGirthCm;
  const volume = line ? line.volumeM3 : registered?.volumeM3;
  return {
    id: registered?.logNo || ref(logId, 'Log'),
    databaseId: logId,
    tripId: trip.id,
    treeId: treeId != null ? String(treeId) : ref(registered?.felledTreeId, 'Felled record'),
    species: speciesId == null ? '—' : live.speciesNames[speciesId] || ref(speciesId, 'Species'),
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

  async function optionalTree(log: TimberLogDto | undefined): Promise<number | undefined> {
    if (log?.felledTreeId == null) return undefined;
    try {
      return (await client.get<{ treeId?: number }>(`/felling/felled-trees/${log.felledTreeId}`)).treeId;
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
    const existing = new Set(trips.map((trip) => trip.id));
    // Do not silently lose a receipt if the trip is outside the list's page limit.
    for (const receipt of receipts) {
      if (!existing.has(receipt.tripId)) {
        trips.push(await client.get<TransportTripDto>(`${TRIPS}/${receipt.tripId}`));
        existing.add(receipt.tripId);
      }
    }
    const arrivals = trips.filter((trip) => ARRIVED.has(trip.status) || byTrip.has(trip.id));
    const rows: ReceivingTrip[] = [];
    // Limit fan-out to six requests at a time for a busy yard.
    for (let index = 0; index < arrivals.length; index += 6) {
      const batch = arrivals.slice(index, index + 6);
      rows.push(...await Promise.all(batch.map(async (trip) => {
        const receipt = byTrip.get(trip.id);
        const ids = receipt?.logsExpected != null ? [] : await manifest(trip.id);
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

    // Displayed labels are logNo. A numeric database ID is accepted as a convenience.
    let registered = (await client.list<TimberLogDto>(LOGS, { logNo: input }))
      .find((row) => row.logNo.toUpperCase() === input.toUpperCase());
    if (!registered && input !== input.toUpperCase()) {
      registered = (await client.list<TimberLogDto>(LOGS, { logNo: input.toUpperCase() }))
        .find((row) => row.logNo.toUpperCase() === input.toUpperCase());
    }
    if (!registered && /^\d+$/.test(input) && Number.isSafeInteger(Number(input)) && Number(input) > 0) {
      registered = await client.get<TimberLogDto>(`${LOGS}/${Number(input)}`);
    }
    if (!registered) throw new Error(`Log ${input} was not found.`);
    if (!live.manifestIds.includes(registered.id)) throw new Error('This log does not belong to the selected trip.');
    if (live.scanned.some((log) => log.databaseId === registered.id)) throw new Error('This log has already been added.');
    if (!['ACTIVE', 'IN_TRANSIT'].includes(registered.status)) {
      throw new Error(`The log cannot be received in status ${registered.status}.`);
    }
    return makeLog(trip, registered.id, registered, await optionalTree(registered));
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

  return { dashboard, details, saveDetails, findLog, addLog, removeLog };
}
