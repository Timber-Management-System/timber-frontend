import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import type { ApiTraceSearchResponse, TimberTraceRecord, TraceableEntityType } from '../types/traceability.types';
import { toTraceRecord } from './trace-mapper';

const ENDPOINT = '/inventory/traceability';

export const MOCK_TRACE_RECORDS: TimberTraceRecord[] = [
  {
    id: 'TRC-001',
    queryCode: 'LOG-001',
    qrTag: 'QR-LOG-001',
    entityType: 'LOG',
    species: 'Teak (Tectona grandis)',
    scientificName: 'Tectona grandis',
    grade: 'Gr-A',
    currentStatus: 'In Yard A - Ready for Sawmill',
    currentLocation: 'Yard A • Bay 04',
    treeId: 'TREE-025',
    siteLot: 'Kurunegala Coupe 04 / Lot B',
    gpsCoordinates: '7.4863° N, 80.3623° E',
    girthAndHeight: '1.85 m girth • 14.2 m height',
    surveyDate: '18 Oct 2026',
    fellingPermitId: 'PER-010',
    transportPermitId: 'TP-2026-042',
    approvingOfficer: 'K. Dissanayake (Range Forest Officer)',
    custodySteps: [
      {
        id: 'STEP-1',
        stepKey: 'permit',
        referenceCode: 'PER-010',
        date: '12 Oct 2026',
        summary: 'Quota approved (45.0 m³)',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-2',
        stepKey: 'survey',
        referenceCode: 'TREE-025',
        date: '18 Oct 2026',
        summary: 'Geo-tagged & approved',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-3',
        stepKey: 'felling',
        referenceCode: 'LOG-001',
        date: '25 Oct 2026',
        summary: 'Felled & QR tagged (0.63 m³)',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-4',
        stepKey: 'transport',
        referenceCode: 'TP-2026-042',
        date: '28 Oct 2026',
        summary: 'Delivered via Lorry WP-LB-4512',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-5',
        stepKey: 'sawmill',
        referenceCode: 'BATCH-019',
        date: '05 Nov 2026',
        summary: 'Scheduled for primary breakdown',
        status: 'IN_PROGRESS',
      },
      {
        id: 'STEP-6',
        stepKey: 'inventory',
        referenceCode: 'YARD-A',
        date: '-',
        summary: 'Awaiting finished grading',
        status: 'PENDING',
      },
    ],
    events: [
      {
        id: 'EVT-101',
        stage: 'Felling Permit Issued',
        timestamp: '12 Oct 2026, 09:30',
        location: 'Forestry Dept - Kurunegala',
        actor: 'K. Dissanayake',
        referenceId: 'PER-010',
        volumeDetails: '45.00 m³ Quota',
        complianceStatus: 'VERIFIED',
      },
      {
        id: 'EVT-102',
        stage: 'Standing Tree Survey',
        timestamp: '18 Oct 2026, 11:15',
        location: 'Coupe 04 / Lot B',
        actor: 'A. Perera (Field Team)',
        referenceId: 'TREE-025',
        volumeDetails: 'Est. 1.42 m³ standing',
        complianceStatus: 'VERIFIED',
      },
      {
        id: 'EVT-103',
        stage: 'Tree Felled & Log Tagged',
        timestamp: '25 Oct 2026, 14:20',
        location: 'Coupe 04 / Lot B',
        actor: 'S. Bandara (Felling Crew)',
        referenceId: 'LOG-001 / QR-LOG-001',
        volumeDetails: '0.63 m³ (Smalian, Under-bark)',
        complianceStatus: 'VERIFIED',
      },
      {
        id: 'EVT-104',
        stage: 'Timber Transport & Delivery',
        timestamp: '28 Oct 2026, 16:45',
        location: 'Coupe 04 → Central Yard A',
        actor: 'R. Wijesinghe (Driver)',
        referenceId: 'TP-2026-042 / DN-108',
        volumeDetails: '0.63 m³ verified (0% variance)',
        complianceStatus: 'VERIFIED',
      },
      {
        id: 'EVT-105',
        stage: 'Yard Stock Intake',
        timestamp: '28 Oct 2026, 17:10',
        location: 'Central Yard A • Bay 04',
        actor: 'Dilini Fernando (Yard Manager)',
        referenceId: 'GRN-2026-074',
        volumeDetails: '0.63 m³ received',
        complianceStatus: 'VERIFIED',
      },
    ],
  },
  {
    id: 'TRC-002',
    queryCode: 'FT-0102',
    qrTag: 'QR-FT-0102',
    entityType: 'FINISHED',
    species: 'Teak Sawn 25x100',
    scientificName: 'Tectona grandis',
    grade: 'Gr-A',
    currentStatus: 'In Finished Shed - Rack 17',
    currentLocation: 'Finished Shed • Rack 17',
    treeId: 'TREE-041',
    siteLot: 'Matale Plantation / Lot A',
    gpsCoordinates: '7.4675° N, 80.6234° E',
    girthAndHeight: '2.10 m girth • 16.0 m height',
    surveyDate: '02 Oct 2026',
    fellingPermitId: 'PER-010',
    transportPermitId: 'TP-2026-039',
    approvingOfficer: 'K. Dissanayake (Range Forest Officer)',
    custodySteps: [
      {
        id: 'STEP-1',
        stepKey: 'permit',
        referenceCode: 'PER-010',
        date: '01 Oct 2026',
        summary: 'Quota approved',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-2',
        stepKey: 'survey',
        referenceCode: 'TREE-041',
        date: '02 Oct 2026',
        summary: 'Geo-tagged & approved',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-3',
        stepKey: 'felling',
        referenceCode: 'LOG-018',
        date: '10 Oct 2026',
        summary: 'Felled & QR tagged (1.20 m³)',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-4',
        stepKey: 'transport',
        referenceCode: 'TP-2026-039',
        date: '14 Oct 2026',
        summary: 'Delivered to Sawmill',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-5',
        stepKey: 'sawmill',
        referenceCode: 'BATCH-014',
        date: '22 Oct 2026',
        summary: '68.5% sawn yield achieved',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-6',
        stepKey: 'inventory',
        referenceCode: 'FT-0102',
        date: '13 Nov 2026',
        summary: '33.50 m³ in Rack 17',
        status: 'COMPLETED',
      },
    ],
    events: [
      {
        id: 'EVT-201',
        stage: 'Sawmill Conversion Completed',
        timestamp: '22 Oct 2026, 15:00',
        location: 'Sawmill Line 01',
        actor: 'M. Silva (Sawmill Supervisor)',
        referenceId: 'BATCH-014',
        volumeDetails: 'Input 1.20 m³ → Output 0.82 m³ (68.5%)',
        complianceStatus: 'VERIFIED',
      },
      {
        id: 'EVT-202',
        stage: 'Quality Grading & Racking',
        timestamp: '23 Oct 2026, 10:15',
        location: 'Finished Shed • Rack 17',
        actor: 'Dilini Fernando (Yard Manager)',
        referenceId: 'FT-0102',
        volumeDetails: 'Grade A • 33.50 m³ on hand',
        complianceStatus: 'VERIFIED',
      },
    ],
  },
  {
    id: 'TRC-003',
    queryCode: 'PER-010',
    qrTag: 'QR-PER-010',
    entityType: 'PERMIT',
    species: 'Teak & Mahogany Coupe Allocation',
    scientificName: 'Tectona grandis / Swietenia macrophylla',
    grade: 'Permit Quota',
    currentStatus: 'Active Permit - 31.2 m³ Harvested of 45.0 m³',
    currentLocation: 'Kurunegala Coupe 04',
    treeId: 'TREE-025 .. TREE-048',
    siteLot: 'Kurunegala Coupe 04 / Lots A–C',
    gpsCoordinates: '7.4863° N, 80.3623° E',
    girthAndHeight: '24 Approved Standing Trees',
    surveyDate: '12 Oct 2026',
    fellingPermitId: 'PER-010',
    transportPermitId: 'TP-2026-039 .. TP-2026-045',
    approvingOfficer: 'K. Dissanayake (Range Forest Officer)',
    custodySteps: [
      {
        id: 'STEP-1',
        stepKey: 'permit',
        referenceCode: 'PER-010',
        date: '12 Oct 2026',
        summary: '45.0 m³ felling quota granted',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-2',
        stepKey: 'survey',
        referenceCode: '24 TREES',
        date: '18 Oct 2026',
        summary: '100% boundary & GPS verified',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-3',
        stepKey: 'felling',
        referenceCode: '18 LOGS',
        date: '25 Oct 2026',
        summary: '31.2 m³ felled & tagged',
        status: 'IN_PROGRESS',
      },
      {
        id: 'STEP-4',
        stepKey: 'transport',
        referenceCode: '4 TRIPS',
        date: '28 Oct 2026',
        summary: '28.5 m³ delivered to yard',
        status: 'IN_PROGRESS',
      },
      {
        id: 'STEP-5',
        stepKey: 'sawmill',
        referenceCode: '3 BATCHES',
        date: '05 Nov 2026',
        summary: 'Processing in Sawmill Line 1',
        status: 'IN_PROGRESS',
      },
      {
        id: 'STEP-6',
        stepKey: 'inventory',
        referenceCode: 'STOCK-IN',
        date: '13 Nov 2026',
        summary: '19.4 m³ graded sawn stock',
        status: 'IN_PROGRESS',
      },
    ],
    events: [
      {
        id: 'EVT-301',
        stage: 'Felling Permit Gazetted & Approved',
        timestamp: '12 Oct 2026, 09:30',
        location: 'Forestry Dept - Kurunegala',
        actor: 'K. Dissanayake',
        referenceId: 'PER-010',
        volumeDetails: '45.00 m³ Authorized Quota',
        complianceStatus: 'VERIFIED',
      },
      {
        id: 'EVT-302',
        stage: 'Coupe Boundary & Tree Marking Completed',
        timestamp: '18 Oct 2026, 15:40',
        location: 'Kurunegala Coupe 04',
        actor: 'A. Perera (Field Team)',
        referenceId: 'TREE-025 .. TREE-048',
        volumeDetails: '24 Trees Marked & Geo-tagged',
        complianceStatus: 'VERIFIED',
      },
      {
        id: 'EVT-303',
        stage: 'Batch Log Extraction & Transport',
        timestamp: '28 Oct 2026, 16:45',
        location: 'Coupe 04 → Central Yard A',
        actor: 'R. Wijesinghe (Transport)',
        referenceId: 'TP-2026-039 .. 045',
        volumeDetails: '28.50 m³ Delivered (13.8 m³ quota left)',
        complianceStatus: 'VERIFIED',
      },
    ],
  },
  {
    id: 'TRC-004',
    queryCode: 'BATCH-019',
    qrTag: 'QR-BATCH-019',
    entityType: 'BATCH',
    species: 'Teak Primary Breakdown Batch',
    scientificName: 'Tectona grandis',
    grade: 'WIP-Gr-A',
    currentStatus: 'In Sawmill Line 01 - Kiln Seasoning',
    currentLocation: 'Sawmill • Kiln Chamber 02',
    treeId: 'TREE-025',
    siteLot: 'Kurunegala Coupe 04 / Lot B',
    gpsCoordinates: '7.4863° N, 80.3623° E',
    girthAndHeight: '1.85 m girth • 14.2 m height',
    surveyDate: '18 Oct 2026',
    fellingPermitId: 'PER-010',
    transportPermitId: 'TP-2026-042',
    approvingOfficer: 'K. Dissanayake (Range Forest Officer)',
    custodySteps: [
      {
        id: 'STEP-1',
        stepKey: 'permit',
        referenceCode: 'PER-010',
        date: '12 Oct 2026',
        summary: 'Quota approved (45.0 m³)',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-2',
        stepKey: 'survey',
        referenceCode: 'TREE-025',
        date: '18 Oct 2026',
        summary: 'Geo-tagged & approved',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-3',
        stepKey: 'felling',
        referenceCode: 'LOG-001',
        date: '25 Oct 2026',
        summary: 'Felled & QR tagged (0.63 m³)',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-4',
        stepKey: 'transport',
        referenceCode: 'TP-2026-042',
        date: '28 Oct 2026',
        summary: 'Delivered to Yard A',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-5',
        stepKey: 'sawmill',
        referenceCode: 'BATCH-019',
        date: '05 Nov 2026',
        summary: 'Sawing completed (71.4% yield)',
        status: 'COMPLETED',
      },
      {
        id: 'STEP-6',
        stepKey: 'inventory',
        referenceCode: 'KILN-02',
        date: '13 Nov 2026',
        summary: 'Moisture reduction in progress',
        status: 'IN_PROGRESS',
      },
    ],
    events: [
      {
        id: 'EVT-401',
        stage: 'Log Issued to Sawmill Line 01',
        timestamp: '05 Nov 2026, 08:15',
        location: 'Sawmill Intake Bay',
        actor: 'M. Silva (Sawmill Supervisor)',
        referenceId: 'LOG-001 → BATCH-019',
        volumeDetails: '0.63 m³ round log input',
        complianceStatus: 'VERIFIED',
      },
      {
        id: 'EVT-402',
        stage: 'Primary Sawing & Yield Recorded',
        timestamp: '05 Nov 2026, 13:40',
        location: 'Sawmill Line 01',
        actor: 'M. Silva (Sawmill Supervisor)',
        referenceId: 'BATCH-019',
        volumeDetails: '0.45 m³ sawn output (71.4% recovery)',
        complianceStatus: 'VERIFIED',
      },
    ],
  },
];

export async function searchTraceRecord(
  query: string,
  entityType: TraceableEntityType | 'ALL' = 'ALL',
): Promise<TimberTraceRecord | null> {
  if (USE_MOCK_API) {
    const q = query.trim().toLowerCase();
    const exactMatch = MOCK_TRACE_RECORDS.find((rec) => {
      if (entityType !== 'ALL' && rec.entityType !== entityType) return false;
      return rec.queryCode.toLowerCase() === q || rec.qrTag.toLowerCase() === q;
    });
    if (exactMatch) return exactMatch;

    return (
      MOCK_TRACE_RECORDS.find((rec) => {
        if (entityType !== 'ALL' && rec.entityType !== entityType) return false;
        return (
          rec.queryCode.toLowerCase().includes(q) ||
          rec.qrTag.toLowerCase().includes(q) ||
          rec.fellingPermitId.toLowerCase().includes(q) ||
          rec.treeId.toLowerCase().includes(q)
        );
      }) ?? null
    );
  }

  // GET /api/v1/inventory/traceability/search?q= : partial match on log no, QR code, batch, invoice, felling
  // permit or tree tag; up to 50 chains, newest log first. The page shows the first one.
  const res = await api.get<ApiTraceSearchResponse>(`${ENDPOINT}/search`, { query: { q: query.trim() } });
  const chains = res.results ?? [];
  if (chains.length === 0) return null;
  const q = query.trim().toLowerCase();
  const exact = chains.find((c) => c.log.logNo.toLowerCase() === q || c.log.qrCode?.toLowerCase() === q);
  return toTraceRecord(exact ?? chains[0], query, entityType);
}
