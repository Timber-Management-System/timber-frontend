/**
 * FR-28 mock data (frontend only – NOT live system data).
 *
 * Everything here is deterministic: no random values and no "now" clock, so the screen renders the
 * same on the server and in the browser. When the backend exists, `api/quality-inspection.api.ts`
 * stops importing this file and the UI keeps working unchanged.
 */
import type {
  AssessmentCriterion,
  AssessmentResult,
  DefectInformation,
  InspectionMovement,
  InspectionRecord,
  InspectionStatus,
  ProductionBatchOption,
  QualityAssessment,
  QualityGrade,
  StockInformation,
} from '../types';

/** The "today" of the demo data (matches the date shown in the FR-28 wireframe). */
export const MOCK_TODAY = '2025-05-23';

/** Inspector pre-selected in the wizard (stands in for the logged-in user until FR-01 exists). */
export const MOCK_CURRENT_INSPECTOR = 'N. Perera';

/**
 * Site-wide demo figures behind the four KPI cards (page 1 of FR-28.pdf). They cover the whole site,
 * so they are larger than the sample records below. Inspections submitted in this session are added
 * on top of them by `calculateStats`.
 */
export const MOCK_STATS_BASELINE = {
  pending: 12,
  dueToday: 4,
  inspectedToday: 28,
  assessedVolume: 142.8,
  passed: 24,
  rejected: 4,
  isolatedVolume: 18.6,
} as const;

// ---------- Master data (selects in the wizard) ----------

export const INSPECTORS = [
  'N. Perera',
  'S. Fernando',
  'A. Silva',
  'R. Jayawardena',
  'K. Wijesinghe',
  'D. Rathnayake',
] as const;

export const TIMBER_SPECIES = ['Teak', 'Mahogany', 'Jak', 'Eucalyptus', 'Pine', 'Halmilla', 'Kumbuk', 'Nedun'] as const;

export const TIMBER_TYPES = [
  'Sawn planks',
  'Sawn timber',
  'Planks',
  'Beams',
  'Floor boards',
  'Rafters',
  'Battens',
  'Door frames',
  'Raw logs',
] as const;

export const STORAGE_LOCATIONS = [
  'Inspection Bay 01',
  'Inspection Bay 02',
  'Inspection Bay 03',
  'Yard A · Zone 1',
  'Yard A · Zone 2',
  'Yard B · Zone 1',
] as const;

/** Production batches still waiting for an inspection. Batches already inspected are filtered out. */
export const PRODUCTION_BATCHES: ProductionBatchOption[] = [
  {
    productionBatchId: 'PB-2025-095',
    productionOrderId: 'PO-2025-0069',
    timberBatchId: 'TB-2025-0412',
    species: 'Teak',
    timberType: 'Sawn planks',
    dimensions: '25 × 100 × 3000 mm',
    quantity: 100,
    volume: 6.4,
    storageLocation: 'Inspection Bay 02',
  },
  {
    productionBatchId: 'PB-2025-096',
    productionOrderId: 'PO-2025-0070',
    timberBatchId: 'TB-2025-0413',
    species: 'Mahogany',
    timberType: 'Beams',
    dimensions: '100 × 200 × 4000 mm',
    quantity: 48,
    volume: 5.8,
    storageLocation: 'Inspection Bay 01',
  },
  {
    productionBatchId: 'PB-2025-097',
    productionOrderId: 'PO-2025-0070',
    timberBatchId: 'TB-2025-0414',
    species: 'Jak',
    timberType: 'Planks',
    dimensions: '38 × 225 × 3000 mm',
    quantity: 80,
    volume: 5.1,
    storageLocation: 'Inspection Bay 01',
  },
  {
    productionBatchId: 'PB-2025-098',
    productionOrderId: 'PO-2025-0071',
    timberBatchId: 'TB-2025-0415',
    species: 'Eucalyptus',
    timberType: 'Battens',
    dimensions: '50 × 50 × 2400 mm',
    quantity: 220,
    volume: 3.3,
    storageLocation: 'Inspection Bay 03',
  },
  {
    productionBatchId: 'PB-2025-099',
    productionOrderId: 'PO-2025-0071',
    timberBatchId: 'TB-2025-0416',
    species: 'Pine',
    timberType: 'Rafters',
    dimensions: '50 × 100 × 3600 mm',
    quantity: 90,
    volume: 4.6,
    storageLocation: 'Inspection Bay 03',
  },
  {
    productionBatchId: 'PB-2025-100',
    productionOrderId: 'PO-2025-0072',
    timberBatchId: 'TB-2025-0417',
    species: 'Kumbuk',
    timberType: 'Floor boards',
    dimensions: '19 × 90 × 1800 mm',
    quantity: 180,
    volume: 5.2,
    storageLocation: 'Inspection Bay 02',
  },
  {
    productionBatchId: 'PB-2025-101',
    productionOrderId: 'PO-2025-0072',
    timberBatchId: 'TB-2025-0418',
    species: 'Nedun',
    timberType: 'Door frames',
    dimensions: '45 × 120 × 2100 mm',
    quantity: 40,
    volume: 2.2,
    storageLocation: 'Inspection Bay 01',
  },
];

// ---------- Inspection records ----------

type Seed = {
  seq: number;
  batch: number;
  species: string;
  type: string;
  quantity: number;
  volume: number;
  grade: QualityGrade;
  inspector: string; // '' = unassigned
  date: string;
  status: InspectionStatus;
  dimensions: string;
  location: string;
};

const SEEDS: Seed[] = [
  {
    seq: 186,
    batch: 94,
    species: 'Teak',
    type: 'Sawn planks',
    quantity: 120,
    volume: 7.8,
    grade: 'A',
    inspector: 'N. Perera',
    date: '2025-05-22',
    status: 'PASSED',
    dimensions: '25 × 100 × 3000 mm',
    location: 'Yard A · Zone 1',
  },
  {
    seq: 185,
    batch: 93,
    species: 'Mahogany',
    type: 'Beams',
    quantity: 64,
    volume: 6.2,
    grade: 'B',
    inspector: 'S. Fernando',
    date: '2025-05-22',
    status: 'PASSED',
    dimensions: '100 × 200 × 4000 mm',
    location: 'Yard A · Zone 2',
  },
  {
    seq: 184,
    batch: 92,
    species: 'Jak',
    type: 'Sawn timber',
    quantity: 88,
    volume: 5.4,
    grade: 'NOT_GRADED',
    inspector: '',
    date: '2025-05-23',
    status: 'PENDING',
    dimensions: '50 × 150 × 3600 mm',
    location: 'Inspection Bay 01',
  },
  {
    seq: 183,
    batch: 91,
    species: 'Eucalyptus',
    type: 'Planks',
    quantity: 46,
    volume: 3.1,
    grade: 'REJECTED',
    inspector: 'N. Perera',
    date: '2025-05-21',
    status: 'REJECTED',
    dimensions: '38 × 225 × 3000 mm',
    location: 'Yard B · Zone 1',
  },
  {
    seq: 182,
    batch: 89,
    species: 'Teak',
    type: 'Floor boards',
    quantity: 175,
    volume: 8.6,
    grade: 'C',
    inspector: 'A. Silva',
    date: '2025-05-21',
    status: 'PASSED',
    dimensions: '19 × 90 × 1800 mm',
    location: 'Yard A · Zone 1',
  },
  {
    seq: 181,
    batch: 88,
    species: 'Teak',
    type: 'Raw logs',
    quantity: 42,
    volume: 22.4,
    grade: 'NOT_GRADED',
    inspector: '',
    date: '2025-05-23',
    status: 'PENDING',
    dimensions: '3.8 m × Ø 42 cm',
    location: 'Yard A · Zone 2',
  },
  {
    seq: 180,
    batch: 87,
    species: 'Mahogany',
    type: 'Floor boards',
    quantity: 140,
    volume: 6.9,
    grade: 'A',
    inspector: 'R. Jayawardena',
    date: '2025-05-20',
    status: 'PASSED',
    dimensions: '19 × 90 × 1800 mm',
    location: 'Yard A · Zone 1',
  },
  {
    seq: 179,
    batch: 86,
    species: 'Pine',
    type: 'Battens',
    quantity: 260,
    volume: 4.2,
    grade: 'B',
    inspector: 'K. Wijesinghe',
    date: '2025-05-20',
    status: 'PASSED',
    dimensions: '38 × 38 × 2400 mm',
    location: 'Yard B · Zone 1',
  },
  {
    seq: 178,
    batch: 85,
    species: 'Jak',
    type: 'Planks',
    quantity: 72,
    volume: 4.6,
    grade: 'C',
    inspector: 'S. Fernando',
    date: '2025-05-19',
    status: 'PASSED',
    dimensions: '38 × 225 × 3000 mm',
    location: 'Yard A · Zone 2',
  },
  {
    seq: 177,
    batch: 84,
    species: 'Teak',
    type: 'Beams',
    quantity: 38,
    volume: 9.4,
    grade: 'A',
    inspector: 'N. Perera',
    date: '2025-05-19',
    status: 'PASSED',
    dimensions: '150 × 250 × 4200 mm',
    location: 'Yard A · Zone 1',
  },
  {
    seq: 176,
    batch: 83,
    species: 'Halmilla',
    type: 'Rafters',
    quantity: 54,
    volume: 5.1,
    grade: 'REJECTED',
    inspector: 'A. Silva',
    date: '2025-05-18',
    status: 'REJECTED',
    dimensions: '50 × 100 × 3600 mm',
    location: 'Yard B · Zone 1',
  },
  {
    seq: 175,
    batch: 82,
    species: 'Kumbuk',
    type: 'Sawn planks',
    quantity: 96,
    volume: 6.0,
    grade: 'B',
    inspector: 'D. Rathnayake',
    date: '2025-05-18',
    status: 'PASSED',
    dimensions: '25 × 150 × 3000 mm',
    location: 'Yard A · Zone 2',
  },
  {
    seq: 174,
    batch: 81,
    species: 'Eucalyptus',
    type: 'Battens',
    quantity: 310,
    volume: 3.8,
    grade: 'NOT_GRADED',
    inspector: '',
    date: '2025-05-23',
    status: 'PENDING',
    dimensions: '50 × 50 × 2400 mm',
    location: 'Inspection Bay 03',
  },
  {
    seq: 173,
    batch: 80,
    species: 'Nedun',
    type: 'Door frames',
    quantity: 48,
    volume: 2.9,
    grade: 'A',
    inspector: 'S. Fernando',
    date: '2025-05-17',
    status: 'PASSED',
    dimensions: '45 × 120 × 2100 mm',
    location: 'Yard A · Zone 1',
  },
  {
    seq: 172,
    batch: 79,
    species: 'Mahogany',
    type: 'Sawn timber',
    quantity: 110,
    volume: 7.2,
    grade: 'B',
    inspector: 'N. Perera',
    date: '2025-05-16',
    status: 'PASSED',
    dimensions: '50 × 150 × 3600 mm',
    location: 'Yard A · Zone 2',
  },
  {
    seq: 171,
    batch: 78,
    species: 'Teak',
    type: 'Planks',
    quantity: 150,
    volume: 8.1,
    grade: 'B',
    inspector: 'R. Jayawardena',
    date: '2025-05-16',
    status: 'PASSED',
    dimensions: '38 × 225 × 3000 mm',
    location: 'Yard A · Zone 1',
  },
  {
    seq: 170,
    batch: 77,
    species: 'Pine',
    type: 'Rafters',
    quantity: 66,
    volume: 4.4,
    grade: 'REJECTED',
    inspector: 'K. Wijesinghe',
    date: '2025-05-15',
    status: 'REJECTED',
    dimensions: '50 × 100 × 3600 mm',
    location: 'Yard B · Zone 1',
  },
  {
    seq: 169,
    batch: 76,
    species: 'Jak',
    type: 'Floor boards',
    quantity: 132,
    volume: 5.7,
    grade: 'C',
    inspector: 'A. Silva',
    date: '2025-05-15',
    status: 'PASSED',
    dimensions: '19 × 90 × 1800 mm',
    location: 'Yard A · Zone 2',
  },
  {
    seq: 168,
    batch: 75,
    species: 'Teak',
    type: 'Sawn timber',
    quantity: 84,
    volume: 6.6,
    grade: 'A',
    inspector: 'D. Rathnayake',
    date: '2025-05-14',
    status: 'PASSED',
    dimensions: '50 × 150 × 3600 mm',
    location: 'Yard A · Zone 1',
  },
  {
    seq: 167,
    batch: 74,
    species: 'Mahogany',
    type: 'Planks',
    quantity: 90,
    volume: 5.9,
    grade: 'NOT_GRADED',
    inspector: '',
    date: '2025-05-22',
    status: 'PENDING',
    dimensions: '38 × 225 × 3000 mm',
    location: 'Inspection Bay 02',
  },
  {
    seq: 166,
    batch: 73,
    species: 'Kumbuk',
    type: 'Beams',
    quantity: 30,
    volume: 4.9,
    grade: 'REJECTED',
    inspector: 'S. Fernando',
    date: '2025-05-13',
    status: 'REJECTED',
    dimensions: '100 × 200 × 4000 mm',
    location: 'Yard B · Zone 1',
  },
  {
    seq: 165,
    batch: 72,
    species: 'Halmilla',
    type: 'Sawn planks',
    quantity: 102,
    volume: 5.5,
    grade: 'C',
    inspector: 'N. Perera',
    date: '2025-05-12',
    status: 'PASSED',
    dimensions: '25 × 150 × 3000 mm',
    location: 'Yard A · Zone 2',
  },
  {
    seq: 164,
    batch: 71,
    species: 'Eucalyptus',
    type: 'Planks',
    quantity: 58,
    volume: 3.4,
    grade: 'NOT_GRADED',
    inspector: 'N. Perera',
    date: '2025-05-23',
    status: 'DRAFT',
    dimensions: '38 × 225 × 3000 mm',
    location: 'Inspection Bay 01',
  },
  {
    seq: 163,
    batch: 70,
    species: 'Nedun',
    type: 'Sawn timber',
    quantity: 76,
    volume: 4.0,
    grade: 'A',
    inspector: 'K. Wijesinghe',
    date: '2025-05-12',
    status: 'PASSED',
    dimensions: '50 × 150 × 3600 mm',
    location: 'Yard A · Zone 1',
  },
];

const CRITERIA: AssessmentCriterion[] = [
  'CRACKS',
  'KNOTS',
  'INSECT_DAMAGE',
  'ROT_OR_DECAY',
  'SURFACE_DEFECTS',
  'DIMENSIONAL_ACCURACY',
  'OVERALL_CONDITION',
];

function checklist(overrides: Partial<QualityAssessment> = {}): QualityAssessment {
  const base = Object.fromEntries(CRITERIA.map((c) => [c, 'PASS' as AssessmentResult])) as QualityAssessment;
  return { ...base, ...overrides };
}

const pad = (n: number, width: number) => String(n).padStart(width, '0');

function shiftDate(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const EMPTY_DEFECTS: DefectInformation = {
  defectType: 'NONE',
  severity: 'NONE',
  affectedQuantity: 0,
  affectedVolume: 0,
  defectDescription: '',
  remarks: '',
};

/** Checklist + defect details that match the grade, so each record tells a consistent story. */
function assessmentFor(seed: Seed): { assessment: QualityAssessment | null; defects: DefectInformation } {
  switch (seed.grade) {
    case 'A':
      return {
        assessment: checklist(),
        defects: { ...EMPTY_DEFECTS, remarks: 'Clean, straight-grained stock. Approved for premium sales.' },
      };
    case 'B':
      return {
        assessment: checklist({ KNOTS: 'MINOR_DEFECT' }),
        defects: {
          defectType: 'KNOTS',
          severity: 'MINOR',
          affectedQuantity: Math.max(1, Math.round(seed.quantity * 0.06)),
          affectedVolume: round2(seed.volume * 0.06),
          defectDescription: 'Small tight knots near the edges of a few pieces.',
          remarks: 'Suitable for general joinery.',
        },
      };
    case 'C':
      return {
        assessment: checklist({ KNOTS: 'MINOR_DEFECT', SURFACE_DEFECTS: 'MINOR_DEFECT', CRACKS: 'MINOR_DEFECT' }),
        defects: {
          defectType: 'SURFACE_DEFECTS',
          severity: 'MINOR',
          affectedQuantity: Math.max(1, Math.round(seed.quantity * 0.15)),
          affectedVolume: round2(seed.volume * 0.15),
          defectDescription: 'Surface checking and rough patches along the faces; light end cracks.',
          remarks: 'Acceptable for construction and non-visible use.',
        },
      };
    case 'REJECTED': {
      const rot = seed.seq % 2 === 0;
      return {
        assessment: checklist(
          rot
            ? { ROT_OR_DECAY: 'MAJOR_DEFECT', OVERALL_CONDITION: 'MAJOR_DEFECT' }
            : { INSECT_DAMAGE: 'MAJOR_DEFECT', OVERALL_CONDITION: 'MAJOR_DEFECT' },
        ),
        defects: {
          defectType: rot ? 'ROT_OR_DECAY' : 'INSECT_DAMAGE',
          severity: 'MAJOR',
          affectedQuantity: Math.round(seed.quantity * 0.6),
          affectedVolume: round2(seed.volume * 0.6),
          defectDescription: rot
            ? 'Heart rot visible on most pieces; moisture staining along the length.'
            : 'Extensive borer holes through the section; frass present.',
          remarks: 'Isolated from sales pending disposal decision.',
        },
      };
    }
    default:
      return { assessment: null, defects: { ...EMPTY_DEFECTS } };
  }
}

function stockFor(seed: Seed): StockInformation {
  const { volume } = seed;
  if (seed.seq === 181) {
    // The raw-log record shown in the details-drawer wireframe.
    return { received: 22.4, processed: 4.48, reserved: 1.6, dispatched: 0, isolated: 0 };
  }
  if (seed.status === 'REJECTED')
    return { received: volume, processed: 0, reserved: 0, dispatched: 0, isolated: volume };
  if (seed.status !== 'PASSED') return { received: volume, processed: 0, reserved: 0, dispatched: 0, isolated: 0 };
  return {
    received: volume,
    processed: 0,
    reserved: seed.seq % 2 === 0 ? round2(volume * 0.2) : 0,
    dispatched: seed.seq % 3 === 0 ? round2(volume * 0.3) : 0,
    isolated: 0,
  };
}

function movementsFor(seed: Seed, receivedOn: string): InspectionMovement[] {
  const hour = 8 + (seed.seq % 8);
  const minute = (seed.seq * 7) % 60;
  const time = (h: number, m: number) => `${pad(h, 2)}:${pad(m, 2)}:00`;
  const base = `MV-${seed.seq}`;
  const events: InspectionMovement[] = [
    {
      id: `${base}-1`,
      description: 'Stock received and recorded',
      occurredAt: `${receivedOn}T${time(10, 5)}`,
      user: 'System',
    },
    {
      id: `${base}-2`,
      description: `Transferred to ${seed.location.startsWith('Inspection') ? seed.location : 'Inspection Bay 02'}`,
      occurredAt: `${shiftDate(receivedOn, 1)}T${time(14, 16)}`,
      user: 'Amal Kumara',
    },
  ];
  if (seed.status === 'PASSED' || seed.status === 'REJECTED') {
    const gradeLabel = seed.grade === 'REJECTED' ? 'rejected' : `graded ${seed.grade}`;
    events.push({
      id: `${base}-3`,
      description: `Quality inspection completed – ${gradeLabel}`,
      occurredAt: `${seed.date}T${time(hour, minute)}`,
      user: seed.inspector,
    });
  }
  // Newest first, as shown in the wireframe.
  return events.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

function buildRecord(seed: Seed): InspectionRecord {
  const { assessment, defects } = assessmentFor(seed);
  const receivedOn = shiftDate(seed.date, seed.status === 'PENDING' ? -1 : -3);
  const isRawLog = seed.type === 'Raw logs';
  const movements = movementsFor(seed, receivedOn);
  return {
    id: `QI-2025-${pad(seed.seq, 4)}`,
    status: seed.status,
    grade: seed.grade,
    information: {
      inspectionId: `QI-2025-${pad(seed.seq, 4)}`,
      inspectionDate: seed.date,
      inspector: seed.inspector,
      productionOrderId: isRawLog ? '' : `PO-2025-${pad(40 + Math.floor(seed.batch / 2), 4)}`,
      productionBatchId: `PB-2025-${pad(seed.batch, 3)}`,
    },
    timber: {
      timberBatchId: `TB-2025-${pad(300 + seed.batch, 4)}`,
      species: seed.species,
      timberType: seed.type,
      dimensions: seed.dimensions,
      quantity: seed.quantity,
      volume: seed.volume,
      storageLocation: seed.location,
    },
    assessment,
    defects,
    evidence: [],
    stockType: isRawLog ? 'Raw log' : 'Processed timber',
    traceability: isRawLog
      ? { originalTreeId: 'TREE-2024-1158', permitId: 'FP-2024-0089', logId: 'LOG-2025-0842', productionOrderId: '' }
      : {
          originalTreeId: `TREE-2024-${pad(1100 + seed.batch, 4)}`,
          permitId: `FP-2024-${pad(60 + (seed.batch % 40), 4)}`,
          logId: `LOG-2025-${pad(800 + seed.batch, 4)}`,
          productionOrderId: `PO-2025-${pad(40 + Math.floor(seed.batch / 2), 4)}`,
        },
    stock: stockFor(seed),
    movements,
    updatedAt: movements[0]?.occurredAt ?? `${seed.date}T09:00:00`,
  };
}

/** 24 records, newest inspection ID first. IDs are unique. */
export const MOCK_INSPECTIONS: InspectionRecord[] = SEEDS.map(buildRecord);
