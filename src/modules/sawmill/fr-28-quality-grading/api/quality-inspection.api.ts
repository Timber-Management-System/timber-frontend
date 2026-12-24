/**
 * FR-28 data access. Components and the hook never call the backend or the sample data directly.
 *
 * Endpoints (backend FR-28): GET and PUT /sawmill/quality-grading/desk. Photos are uploaded to /files first and
 * the inspection keeps their ids. NEXT_PUBLIC_USE_MOCK_API=true uses the sample data, kept only in React state.
 */
import { api, buildUrl, USE_MOCK_API } from '@/shared/lib/api-client';

import {
  INSPECTORS,
  MOCK_CURRENT_INSPECTOR,
  MOCK_INSPECTIONS,
  MOCK_TODAY,
  PRODUCTION_BATCHES,
  STORAGE_LOCATIONS,
  TIMBER_SPECIES,
  TIMBER_TYPES,
} from '../data/mock-inspections';
import type {
  DefectInformation,
  InspectionMasterData,
  InspectionRecord,
  InspectionStatus,
  QualityAssessment,
  QualityGrade,
} from '../types';

const DESK = '/sawmill/quality-grading/desk';

/** Simulated network time so the "saving…" states are visible. Mock only. */
const MOCK_LATENCY_MS = 450;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

type TimberDto = {
  timberBatchId: string | null;
  species: string | null;
  timberType: string | null;
  dimensions: string | null;
  quantity: number | null;
  volume: number | null;
  storageLocation: string | null;
};

type RecordDto = {
  inspectionNo: string;
  status: InspectionStatus;
  grade: QualityGrade;
  inspectionDate: string;
  inspector: string | null;
  orderNo: string | null;
  batchNo: string | null;
  timber: TimberDto;
  assessment: QualityAssessment | null;
  defect: DefectInformation | null;
  evidence: { fileId: number; name: string | null; size: number; mimeType: string | null }[];
  trace: { treeId: string | null; permitId: string | null; logId: string | null };
  stock: { processed: number | null; reserved: number | null; isolated: number | null };
  movements: { id: string; description: string | null; occurredAt: string | null; user: string | null }[];
  updatedAt: string;
};

type DeskDto = {
  records: RecordDto[];
  batches: { batchNo: string; orderNo: string | null; timber: TimberDto }[];
  inspectors: string[];
  species: string[];
  locations: string[];
  currentInspector: string;
  today: string;
};

const NO_DEFECT: DefectInformation = {
  defectType: 'NONE',
  severity: 'NONE',
  affectedQuantity: 0,
  affectedVolume: 0,
  defectDescription: '',
  remarks: '',
};

const fileUrl = (id: number | string) => buildUrl(`/files/${id}/content`).toString();

const timberOf = (t: TimberDto) => ({
  timberBatchId: t.timberBatchId ?? '',
  species: t.species ?? '',
  timberType: t.timberType ?? '',
  dimensions: t.dimensions ?? '',
  quantity: Number(t.quantity ?? 0),
  volume: Number(t.volume ?? 0),
  storageLocation: t.storageLocation ?? '',
});

function toRecord(r: RecordDto): InspectionRecord {
  const timber = timberOf(r.timber);
  return {
    id: r.inspectionNo,
    status: r.status,
    grade: r.grade,
    information: {
      inspectionId: r.inspectionNo,
      inspectionDate: r.inspectionDate,
      inspector: r.inspector ?? '',
      productionOrderId: r.orderNo ?? '',
      productionBatchId: r.batchNo ?? '',
    },
    timber,
    assessment: r.assessment,
    defects: r.defect ?? NO_DEFECT,
    evidence: r.evidence.map((e) => ({
      id: String(e.fileId),
      name: e.name ?? '',
      size: e.size,
      mimeType: e.mimeType ?? '',
      previewUrl: fileUrl(e.fileId),
    })),
    stockType: 'Processed timber',
    traceability: {
      originalTreeId: r.trace.treeId ?? '-',
      permitId: r.trace.permitId ?? '-',
      logId: r.trace.logId ?? '-',
      productionOrderId: r.orderNo ?? '',
    },
    stock: {
      received: timber.volume,
      processed: Number(r.stock.processed ?? 0),
      reserved: Number(r.stock.reserved ?? 0),
      dispatched: 0,
      isolated: Number(r.stock.isolated ?? 0),
    },
    movements: r.movements.map((m) => ({
      id: m.id,
      description: m.description ?? '',
      occurredAt: m.occurredAt ?? '',
      user: m.user ?? '',
    })),
    updatedAt: r.updatedAt,
  };
}

/** Records and the choices of the wizard, loaded together. */
export async function loadInspections(): Promise<{ records: InspectionRecord[]; master: InspectionMasterData }> {
  if (USE_MOCK_API) {
    return {
      records: MOCK_INSPECTIONS,
      master: {
        inspectors: INSPECTORS,
        species: TIMBER_SPECIES,
        timberTypes: TIMBER_TYPES,
        storageLocations: STORAGE_LOCATIONS,
        batches: PRODUCTION_BATCHES,
        today: MOCK_TODAY,
        currentInspector: MOCK_CURRENT_INSPECTOR,
      },
    };
  }
  const desk = await api.get<DeskDto>(DESK);
  return {
    records: desk.records.map(toRecord),
    master: {
      inspectors: desk.inspectors,
      species: desk.species,
      timberTypes: ['Sawn timber'],
      storageLocations: desk.locations,
      batches: desk.batches.map((b) => {
        const timber = timberOf(b.timber);
        return { ...timber, productionBatchId: b.batchNo, productionOrderId: b.orderNo ?? '' };
      }),
      today: desk.today,
      currentInspector: desk.currentInspector,
    },
  };
}

/** Uploads the photos added in this session and returns the file ids of all photos. */
async function fileIds(record: InspectionRecord): Promise<number[]> {
  const ids: number[] = [];
  for (const item of record.evidence) {
    if (/^\d+$/.test(item.id)) {
      ids.push(Number(item.id));
      continue;
    }
    const form = new FormData();
    form.append('file', await (await fetch(item.previewUrl)).blob(), item.name);
    ids.push((await api.upload<{ id: number }>('/files', form)).id);
  }
  return ids;
}

/**
 * Saves an inspection and returns the stored record. For a draft the status must be DRAFT;
 * a submission must be PASSED or REJECTED. `isNew` marks a record the server has not seen yet.
 */
export async function saveInspection(
  record: InspectionRecord,
  intent: Extract<InspectionStatus, 'DRAFT' | 'PASSED' | 'REJECTED'>,
  isNew: boolean,
): Promise<InspectionRecord> {
  if (USE_MOCK_API) {
    await wait(MOCK_LATENCY_MS);
    return { ...record, status: intent };
  }
  const { information, timber, defects } = record;
  const saved = await api.put<RecordDto>(DESK, {
    inspectionNo: isNew ? null : record.id,
    intent,
    inspectionDate: information.inspectionDate || null,
    inspector: information.inspector,
    batchNo: information.productionBatchId,
    timber,
    grade: record.grade,
    assessment: record.assessment,
    defect: defects,
    isolatedM3: defects.affectedVolume > 0 ? defects.affectedVolume : timber.volume,
    evidenceFileIds: await fileIds(record),
  });
  return toRecord(saved);
}
