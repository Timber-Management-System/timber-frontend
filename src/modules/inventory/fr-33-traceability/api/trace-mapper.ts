/**
 * Turns the backend's chain of custody (GET /inventory/traceability/search) into the record the
 * traceability page shows. Pure functions, no imports with side effects, so they are unit tested.
 */
import type {
  ApiCustodyChain,
  ChainOfCustodyStep,
  CustodyStepStatus,
  TimberTraceRecord,
  TraceableEntityType,
  TraceLifecycleEvent,
} from '../types/traceability.types';

const DASH = '—';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-10-12' or an ISO date-time → '12 Oct 2026' (the page's date style). */
export function traceDate(iso: string | null | undefined): string {
  if (!iso) return DASH;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  return `${m[3]} ${MONTHS[Number(m[2]) - 1] ?? m[2]} ${m[1]}`;
}

/** ISO date-time → '12 Oct 2026 14:05' in Sri Lanka time; a plain date stays a date. */
export function traceDateTime(iso: string | null | undefined): string {
  if (!iso) return DASH;
  if (!iso.includes('T')) return traceDate(iso);
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const local = new Date(d.getTime() + 330 * 60_000); // Asia/Colombo is UTC+05:30, no daylight saving
  const hh = String(local.getUTCHours()).padStart(2, '0');
  const mm = String(local.getUTCMinutes()).padStart(2, '0');
  return `${traceDate(local.toISOString())} ${hh}:${mm}`;
}

const m3 = (v: number | null | undefined) => (v == null ? DASH : `${Number(v).toFixed(3)} m³`);
const text = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' • ') || DASH;

function step(
  n: number,
  stepKey: ChainOfCustodyStep['stepKey'],
  done: boolean,
  referenceCode: string | undefined,
  date: string | undefined,
  summary: string,
): ChainOfCustodyStep {
  return {
    id: `STEP-${n}`,
    stepKey,
    referenceCode: referenceCode || DASH,
    date: done ? traceDate(date) : DASH,
    summary: done ? summary : DASH,
    status: (done ? 'COMPLETED' : 'PENDING') as CustodyStepStatus,
  };
}

/** The six custody steps; the first step not reached after a completed one is "in progress". */
function custodySteps(c: ApiCustodyChain): ChainOfCustodyStep[] {
  const steps = [
    step(
      1,
      'permit',
      !!c.permit?.permitNo,
      c.permit?.permitNo,
      c.permit?.validFrom,
      `${c.permit?.status ?? ''}`.trim() || DASH,
    ),
    step(2, 'survey', !!c.tree, c.tree?.treeNo, c.tree?.surveyedOn, text(c.tree?.speciesName, c.tree?.lotNo)),
    step(
      3,
      'felling',
      !!c.felledTree?.felledOn,
      c.log.logNo,
      c.felledTree?.felledOn,
      `${m3(c.log.volumeM3)}${c.log.qrCode ? ' • QR' : ''}`,
    ),
    step(
      4,
      'transport',
      !!c.trip,
      c.trip?.transportPermitNo || c.trip?.tripNo,
      c.trip?.arrivedAt ?? c.trip?.departedAt,
      text(c.trip?.vehicleRegNo, c.trip?.driverName),
    ),
    step(
      5,
      'sawmill',
      !!(c.receipt || c.processingOrder || c.outputBatch),
      c.outputBatch?.batchNo || c.processingOrder?.orderNo || c.receipt?.receiptNo,
      c.outputBatch?.producedOn ?? c.processingOrder?.plannedDate ?? c.receipt?.receivedAt,
      c.outputBatch ? m3(c.outputBatch.totalM3) : text(c.receipt?.yardLocationName, c.processingOrder?.status),
    ),
    step(
      6,
      'inventory',
      !!(c.stockItem || c.dispatch || c.invoice),
      c.invoice?.invoiceNo || c.dispatch?.dispatchNo || c.stockItem?.itemCode,
      c.invoice?.issueDate ?? c.dispatch?.dispatchDate,
      c.dispatch ? text(c.dispatch.salesOrderNo, c.dispatch.status) : m3(c.stockItem?.onHandM3),
    ),
  ];
  const lastDone = steps.map((s) => s.status).lastIndexOf('COMPLETED');
  const next = steps[lastDone + 1];
  if (lastDone >= 0 && next) next.status = 'IN_PROGRESS';
  return steps;
}

/** Every dated event on the chain, oldest first. */
function events(c: ApiCustodyChain, location: string): TraceLifecycleEvent[] {
  const verified = c.br03Compliant ? 'VERIFIED' : 'PENDING_CHECK';
  const site = text(c.tree?.siteName, c.tree?.lotNo);
  const rows: (TraceLifecycleEvent & { sort: string })[] = [];
  const add = (
    stage: string,
    at: string | undefined,
    where: string,
    actor: string | undefined,
    ref: string | undefined,
    volume: string,
  ) => {
    if (!at) return;
    rows.push({
      id: `EVT-${rows.length + 1}`,
      sort: at,
      stage,
      stageKey: `traceability.timeline.stage.${stage}`,
      timestamp: traceDateTime(at),
      location: where || DASH,
      actor: actor || DASH,
      referenceId: ref || DASH,
      volumeDetails: volume,
      complianceStatus: verified,
    });
  };
  add('permitValid', c.permit?.validFrom, site, c.permit?.issuingOfficer, c.permit?.permitNo, DASH);
  add('surveyed', c.tree?.surveyedOn, site, undefined, c.tree?.treeNo, DASH);
  add('felled', c.felledTree?.felledOn, site, undefined, c.felledTree?.workOrderNo, m3(c.felledTree?.totalVolumeM3));
  add('departed', c.trip?.departedAt, site, c.trip?.driverName, c.trip?.tripNo, m3(c.log.volumeM3));
  add('arrived', c.trip?.arrivedAt, location, c.trip?.driverName, c.trip?.tripNo, m3(c.log.volumeM3));
  add(
    'received',
    c.receipt?.receivedAt,
    c.receipt?.yardLocationName ?? DASH,
    undefined,
    c.receipt?.receiptNo,
    m3(c.receipt?.totalM3),
  );
  add(
    'processing',
    c.processingOrder?.plannedDate,
    location,
    undefined,
    c.processingOrder?.orderNo,
    m3(c.processingOrder?.targetOutputM3),
  );
  add(
    'produced',
    c.outputBatch?.producedOn,
    location,
    undefined,
    c.outputBatch?.batchNo ?? c.outputBatch?.outputNo,
    m3(c.outputBatch?.totalM3),
  );
  add('dispatched', c.dispatch?.dispatchDate, location, undefined, c.dispatch?.dispatchNo, DASH);
  add('invoiced', c.invoice?.issueDate, DASH, undefined, c.invoice?.invoiceNo, DASH);
  return rows.sort((a, b) => a.sort.localeCompare(b.sort)).map((e, i) => ({ ...withoutSort(e), id: `EVT-${i + 1}` }));
}

function withoutSort(e: TraceLifecycleEvent & { sort: string }): TraceLifecycleEvent {
  const copy: Partial<TraceLifecycleEvent & { sort: string }> = { ...e };
  delete copy.sort;
  return copy as TraceLifecycleEvent;
}

/** Which kind of record the search term named (the page's entity type). */
function entityTypeOf(c: ApiCustodyChain, query: string, requested: TraceableEntityType | 'ALL'): TraceableEntityType {
  if (requested !== 'ALL') return requested;
  const q = query.trim().toLowerCase();
  if (c.permit?.permitNo?.toLowerCase().includes(q)) return 'PERMIT';
  if (c.stockItem?.batchNo?.toLowerCase().includes(q) || c.invoice?.invoiceNo?.toLowerCase().includes(q))
    return 'FINISHED';
  if (c.outputBatch?.batchNo?.toLowerCase().includes(q)) return 'BATCH';
  return 'LOG';
}

export function toTraceRecord(
  c: ApiCustodyChain,
  query: string,
  requested: TraceableEntityType | 'ALL' = 'ALL',
): TimberTraceRecord {
  const tree = c.tree;
  const location = c.receipt?.yardLocationName ?? (c.trip ? DASH : text(tree?.siteName, tree?.lotNo));
  const status =
    c.invoice?.status ??
    c.dispatch?.status ??
    c.stockItem?.status ??
    c.outputBatch?.status ??
    c.receipt?.status ??
    c.trip?.status ??
    c.log.status;
  return {
    id: String(c.log.id),
    queryCode: c.log.logNo,
    qrTag: c.log.qrCode || DASH,
    entityType: entityTypeOf(c, query, requested),
    species: tree?.speciesName
      ? tree.scientificName
        ? `${tree.speciesName} (${tree.scientificName})`
        : tree.speciesName
      : DASH,
    scientificName: tree?.scientificName || DASH,
    grade: c.stockItem?.grade || c.log.grade || DASH,
    currentStatus: status || DASH,
    currentLocation: location,
    treeId: tree?.treeNo || DASH,
    siteLot: text(tree?.siteName, tree?.lotNo).replace(' • ', ' / '),
    gpsCoordinates:
      tree?.latitude != null && tree.longitude != null
        ? `${Number(tree.latitude).toFixed(4)}° N, ${Number(tree.longitude).toFixed(4)}° E`
        : DASH,
    girthAndHeight:
      tree?.girthCm != null || tree?.heightM != null
        ? `${tree?.girthCm != null ? `${(Number(tree.girthCm) / 100).toFixed(2)} m girth` : DASH} • ${tree?.heightM != null ? `${Number(tree.heightM).toFixed(1)} m height` : DASH}`
        : DASH,
    surveyDate: traceDate(tree?.surveyedOn),
    fellingPermitId: c.permit?.permitNo || DASH,
    transportPermitId: c.trip?.transportPermitNo || DASH,
    approvingOfficer: c.permit?.issuingOfficer || DASH,
    treePhotoUrl: tree?.photoUrl ?? undefined,
    custodySteps: custodySteps(c),
    events: events(c, location),
    br03Compliant: c.br03Compliant,
  };
}

/** A blank record: what the page shows before the first search against the backend. */
export const EMPTY_TRACE_RECORD: TimberTraceRecord = {
  id: '',
  queryCode: '',
  qrTag: '',
  entityType: 'LOG',
  species: DASH,
  scientificName: DASH,
  grade: DASH,
  currentStatus: DASH,
  currentLocation: DASH,
  treeId: DASH,
  siteLot: DASH,
  gpsCoordinates: DASH,
  girthAndHeight: DASH,
  surveyDate: DASH,
  fellingPermitId: DASH,
  transportPermitId: DASH,
  approvingOfficer: DASH,
  treePhotoUrl: undefined,
  custodySteps: [],
  events: [],
};