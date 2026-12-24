/**
 * Pure helper functions for FR-28 (no React, no side effects) so they are easy to test and reuse.
 *
 * Only rules that appear in the task / wireframe are implemented here. There is deliberately NO
 * automatic grading: the inspector chooses the grade, and the only grade → status mapping is the
 * conservative demo rule in `getStatusForGrade`.
 */
import { MOCK_STATS_BASELINE, MOCK_TODAY } from '../data/mock-inspections';
import type {
  AssessmentCriterion,
  AssessmentResult,
  InspectionFilters,
  InspectionFormData,
  InspectionMovement,
  InspectionRecord,
  InspectionStats,
  InspectionStatus,
  ProductionBatchOption,
  QualityAssessment,
  QualityGrade,
  SelectableGrade,
} from '../types';
import { CHECKLIST_CRITERIA, GRADE_LABELS, STATUS_LABELS } from './inspection-options';

// ---------- Defaults ----------

export const DEFAULT_FILTERS: InspectionFilters = { search: '', species: 'ALL', grade: 'ALL', status: 'ALL', date: '' };

/** Wireframe default: every checklist row starts on "Pass". The inspector changes what differs. */
export function createDefaultAssessment(result: AssessmentResult = 'PASS'): QualityAssessment {
  return Object.fromEntries(CHECKLIST_CRITERIA.map(({ key }) => [key, result])) as QualityAssessment;
}

// ---------- Formatting ----------

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2025-05-22' → '22 May 2025'. Returns the input unchanged if it is not a valid ISO date. */
export function formatDate(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const [, year, month, day] = match;
  const monthName = MONTHS[Number(month) - 1];
  return monthName ? `${Number(day)} ${monthName} ${year}` : iso;
}

/** '2025-05-22T09:42:00' → '22 May 2025 · 09:42'. */
export function formatDateTime(iso: string): string {
  const time = /T(\d{2}:\d{2})/.exec(iso)?.[1];
  return time ? `${formatDate(iso)} · ${time}` : formatDate(iso);
}

/** 7.8 → '7.8 m³', 4.48 → '4.48 m³' (up to two decimals, no trailing zeros). */
export function formatVolume(volume: number): string {
  return `${Number(volume.toFixed(2))} m³`;
}

/** Volume with a fixed number of decimals (used in the drawer's stock grid, e.g. 22.40 m³). */
export function formatVolumeFixed(volume: number, decimals = 2): string {
  return `${volume.toFixed(decimals)} m³`;
}

export function formatQuantity(quantity: number, unit = 'pcs'): string {
  return `${quantity.toLocaleString('en-US')} ${unit}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getGradeLabel(grade: QualityGrade): string {
  return GRADE_LABELS[grade];
}

export function getStatusLabel(status: InspectionStatus): string {
  return STATUS_LABELS[status];
}

/** Inspector name for display; an empty value means nobody is assigned yet. */
export function getInspectorLabel(inspector: string): string {
  return inspector || 'Unassigned';
}

/** Stock availability text for the drawer header, derived from the inspection status. */
export function getAvailabilityLabel(status: InspectionStatus): string {
  switch (status) {
    case 'PASSED':
      return 'Available';
    case 'REJECTED':
      return 'Isolated from sales';
    case 'PENDING':
      return 'Awaiting inspection';
    default:
      return 'Draft';
  }
}

// ---------- Filtering & searching ----------

const normalise = (value: string) => value.trim().toLowerCase();

/** Matches inspection ID, batch ID, timber ID, species and timber type (case-insensitive). */
export function matchesSearch(record: InspectionRecord, search: string): boolean {
  const query = normalise(search);
  if (!query) return true;
  return [
    record.id,
    record.information.productionBatchId,
    record.timber.timberBatchId,
    record.timber.species,
    record.timber.timberType,
  ].some((field) => field.toLowerCase().includes(query));
}

export function filterInspections(records: InspectionRecord[], filters: InspectionFilters): InspectionRecord[] {
  return records.filter(
    (record) =>
      matchesSearch(record, filters.search) &&
      (filters.species === 'ALL' || record.timber.species === filters.species) &&
      (filters.grade === 'ALL' || record.grade === filters.grade) &&
      (filters.status === 'ALL' || record.status === filters.status) &&
      (!filters.date || record.information.inspectionDate === filters.date),
  );
}

export function haveActiveFilters(filters: InspectionFilters): boolean {
  return (
    normalise(filters.search) !== '' ||
    filters.species !== 'ALL' ||
    filters.grade !== 'ALL' ||
    filters.status !== 'ALL' ||
    filters.date !== ''
  );
}

/** Species options for the filter, derived from the records (alphabetical, no duplicates). */
export function getSpeciesOptions(records: InspectionRecord[]): string[] {
  return [...new Set(records.map((r) => r.timber.species))].sort((a, b) => a.localeCompare(b));
}

// ---------- Pagination ----------

export function getPageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Keeps a page number inside 1…pageCount (e.g. after filtering shrinks the list). */
export function clampPage(page: number, total: number, pageSize: number): number {
  return Math.min(Math.max(1, page), getPageCount(total, pageSize));
}

/** Page buttons to show: all pages when few, otherwise first, last and a window around the current page. */
export function getPageItems(page: number, pageCount: number): (number | 'gap')[] {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const pages = new Set([1, pageCount, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pageCount));
  const sorted = [...pages].sort((a, b) => a - b);
  const items: (number | 'gap')[] = [];
  sorted.forEach((p, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && p - previous > 1) items.push('gap');
    items.push(p);
  });
  return items;
}

export function paginate<T>(items: T[], page: number, pageSize: number): T[] {
  const start = (clampPage(page, items.length, pageSize) - 1) * pageSize;
  return items.slice(start, start + pageSize);
}

// ---------- Statistics ----------

const round1 = (n: number) => Math.round(n * 10) / 10;

/** What the user did in this browser session. Drives the KPI changes on top of the demo baseline. */
export interface SessionActivity {
  /** IDs of inspections submitted (or re-submitted) in this session. */
  submittedIds: ReadonlySet<string>;
  /** IDs of submitted inspections that used to be Pending (they leave the pending count). */
  completedPendingIds: ReadonlySet<string>;
}

export const EMPTY_SESSION_ACTIVITY: SessionActivity = { submittedIds: new Set(), completedPendingIds: new Set() };

/**
 * KPI figures. Starts from the site-wide demo baseline and adds what the user did in this session:
 *  - a submitted inspection dated "today" counts as inspected (and passed / rejected) with its volume;
 *  - completing a record that was pending lowers the pending count by one.
 * Drafts never count. These are demonstration numbers, not live data.
 */
/** Figures of the records themselves, for data that comes from the server. */
function liveStats(records: InspectionRecord[], today: string): InspectionStats {
  const sum = (list: InspectionRecord[]) => round1(list.reduce((total, r) => total + r.timber.volume, 0));
  const pending = records.filter((r) => r.status === 'PENDING');
  const done = records.filter(
    (r) => (r.status === 'PASSED' || r.status === 'REJECTED') && r.information.inspectionDate === today,
  );
  const passed = done.filter((r) => r.status === 'PASSED').length;
  const rejected = records.filter((r) => r.status === 'REJECTED');
  return {
    pending: pending.length,
    dueToday: pending.filter((r) => r.information.inspectionDate <= today).length,
    inspectedToday: done.length,
    assessedVolume: sum(done),
    passed,
    passRate: done.length > 0 ? round1((passed / done.length) * 100) : 0,
    rejected: rejected.length,
    isolatedVolume: round1(rejected.reduce((total, r) => total + r.stock.isolated, 0)),
  };
}

/** `liveToday` is the server date; without it the sample figures of the mock screen are used. */
export function calculateStats(
  records: InspectionRecord[],
  session: SessionActivity,
  liveToday?: string,
): InspectionStats {
  if (liveToday !== undefined) return liveStats(records, liveToday);
  const base = MOCK_STATS_BASELINE;
  let inspectedToday: number = base.inspectedToday;
  let assessedVolume: number = base.assessedVolume;
  let passed: number = base.passed;
  let rejected: number = base.rejected;
  let isolatedVolume: number = base.isolatedVolume;

  for (const record of records) {
    if (!session.submittedIds.has(record.id)) continue;
    if (record.status !== 'PASSED' && record.status !== 'REJECTED') continue;
    if (record.information.inspectionDate !== MOCK_TODAY) continue;
    inspectedToday += 1;
    assessedVolume += record.timber.volume;
    if (record.status === 'PASSED') {
      passed += 1;
    } else {
      rejected += 1;
      isolatedVolume += record.timber.volume;
    }
  }

  const completedPending = [...session.completedPendingIds].filter((id) => {
    const record = records.find((r) => r.id === id);
    return record !== undefined && (record.status === 'PASSED' || record.status === 'REJECTED');
  }).length;

  return {
    pending: Math.max(0, base.pending - completedPending),
    dueToday: Math.max(0, base.dueToday - Math.min(completedPending, base.dueToday)),
    inspectedToday,
    assessedVolume: round1(assessedVolume),
    passed,
    passRate: inspectedToday > 0 ? round1((passed / inspectedToday) * 100) : 0,
    rejected,
    isolatedVolume: round1(isolatedVolume),
  };
}

// ---------- IDs ----------

const INSPECTION_ID_PATTERN = /^QI-(\d{4})-(\d+)$/;

/** Next unused inspection ID (QI-2025-0187 after …0186). Never returns an ID that already exists. */
export function generateInspectionId(existingIds: readonly string[], year = Number(MOCK_TODAY.slice(0, 4))): string {
  const taken = new Set(existingIds);
  let max = 0;
  for (const id of existingIds) {
    const match = INSPECTION_ID_PATTERN.exec(id);
    if (match && Number(match[1]) === year) max = Math.max(max, Number(match[2]));
  }
  let next = max + 1;
  let candidate = `QI-${year}-${String(next).padStart(4, '0')}`;
  while (taken.has(candidate)) {
    next += 1;
    candidate = `QI-${year}-${String(next).padStart(4, '0')}`;
  }
  return candidate;
}

// ---------- Grade / status ----------

/**
 * Demo rule (not an official business rule): the grade the inspector selected decides the status.
 * Grades A, B and C → Passed. Rejected → Rejected. No grade selected → Pending.
 */
export function getStatusForGrade(grade: SelectableGrade | null): InspectionStatus {
  return grade === null ? 'PENDING' : getSubmittedStatus(grade);
}

/** Status of an inspection that is being submitted with a grade. */
export function getSubmittedStatus(grade: SelectableGrade): 'PASSED' | 'REJECTED' {
  return grade === 'REJECTED' ? 'REJECTED' : 'PASSED';
}

/** Non-blocking warning shown when Grade A is selected although a major defect was recorded. */
export function hasMajorDefect(assessment: QualityAssessment): boolean {
  return (Object.keys(assessment) as AssessmentCriterion[]).some((key) => assessment[key] === 'MAJOR_DEFECT');
}

// ---------- Defect validation ----------

export interface AffectedValidation {
  quantityError?: 'negative' | 'exceeds' | 'invalid';
  volumeError?: 'negative' | 'exceeds' | 'invalid';
}

/** Affected quantity / volume must be ≥ 0 and cannot exceed the inspected quantity / volume. */
export function validateAffected(
  affectedQuantity: number,
  affectedVolume: number,
  inspectedQuantity: number,
  inspectedVolume: number,
): AffectedValidation {
  const result: AffectedValidation = {};
  if (!Number.isFinite(affectedQuantity)) result.quantityError = 'invalid';
  else if (affectedQuantity < 0) result.quantityError = 'negative';
  else if (affectedQuantity > inspectedQuantity) result.quantityError = 'exceeds';
  if (!Number.isFinite(affectedVolume)) result.volumeError = 'invalid';
  else if (affectedVolume < 0) result.volumeError = 'negative';
  else if (affectedVolume > inspectedVolume) result.volumeError = 'exceeds';
  return result;
}

// ---------- Batches ----------

/** Batches offered in the wizard: those not inspected yet, plus the one already on the form. */
export function getAvailableBatches(
  batches: ProductionBatchOption[],
  records: InspectionRecord[],
  currentBatchId = '',
): ProductionBatchOption[] {
  const used = new Set(records.map((r) => r.information.productionBatchId));
  return batches.filter((b) => !used.has(b.productionBatchId) || b.productionBatchId === currentBatchId);
}

// ---------- Form ⇄ record conversion ----------

export function createEmptyFormData(
  inspectionId: string,
  inspectionDate: string,
  inspector: string,
): InspectionFormData {
  return {
    inspectionId,
    inspectionDate,
    inspector,
    productionOrderId: '',
    productionBatchId: '',
    timberBatchId: '',
    species: '',
    timberType: '',
    dimensions: '',
    quantity: '',
    volume: '',
    storageLocation: '',
    grade: null,
    assessment: createDefaultAssessment(),
    defectType: 'NONE',
    severity: 'NONE',
    affectedQuantity: '0',
    affectedVolume: '0',
    defectDescription: '',
    remarks: '',
    evidence: [],
  };
}

export function recordToFormData(record: InspectionRecord): InspectionFormData {
  const { information, timber, defects } = record;
  return {
    inspectionId: record.id,
    inspectionDate: information.inspectionDate,
    inspector: information.inspector,
    productionOrderId: information.productionOrderId,
    productionBatchId: information.productionBatchId,
    timberBatchId: timber.timberBatchId,
    species: timber.species,
    timberType: timber.timberType,
    dimensions: timber.dimensions,
    quantity: String(timber.quantity),
    volume: String(timber.volume),
    storageLocation: timber.storageLocation,
    grade: record.grade === 'NOT_GRADED' ? null : record.grade,
    assessment: record.assessment ?? createDefaultAssessment(),
    defectType: defects.defectType,
    severity: defects.severity,
    affectedQuantity: String(defects.affectedQuantity),
    affectedVolume: String(defects.affectedVolume),
    defectDescription: defects.defectDescription,
    remarks: defects.remarks,
    evidence: record.evidence,
  };
}

/** Parses a number typed by the user. Empty or invalid input becomes NaN. */
export function parseNumber(value: string): number {
  return value.trim() === '' ? Number.NaN : Number(value);
}

/** Local clock time on the demo date, e.g. '2025-05-23T14:05:00'. Used for "last updated" stamps. */
export function createTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${MOCK_TODAY}T${pad(date.getHours())}:${pad(date.getMinutes())}:00`;
}

/**
 * Builds a full record from the wizard form. `base` is the record being completed or edited (keeps its
 * traceability, stock and movement history); without it a minimal new record is created.
 */
export function formDataToRecord(
  form: InspectionFormData,
  status: InspectionStatus,
  base?: InspectionRecord,
  timestamp: string = createTimestamp(),
): InspectionRecord {
  const quantity = parseNumber(form.quantity);
  const volume = parseNumber(form.volume);
  const affectedQuantity = parseNumber(form.affectedQuantity);
  const affectedVolume = parseNumber(form.affectedVolume);
  const grade: QualityGrade = form.grade ?? 'NOT_GRADED';
  const isFinal = status === 'PASSED' || status === 'REJECTED';

  const movements: InspectionMovement[] = [...(base?.movements ?? [])];
  if (isFinal) {
    movements.unshift({
      id: `${form.inspectionId}-MV-${movements.length + 1}`,
      description:
        grade === 'REJECTED'
          ? 'Quality inspection completed – rejected'
          : `Quality inspection completed – graded ${grade}`,
      occurredAt: timestamp,
      user: form.inspector,
    });
  }

  return {
    id: form.inspectionId,
    status,
    grade,
    information: {
      inspectionId: form.inspectionId,
      inspectionDate: form.inspectionDate,
      inspector: form.inspector,
      productionOrderId: form.productionOrderId,
      productionBatchId: form.productionBatchId,
    },
    timber: {
      timberBatchId: form.timberBatchId.trim(),
      species: form.species,
      timberType: form.timberType,
      dimensions: form.dimensions.trim(),
      quantity: Number.isFinite(quantity) ? quantity : 0,
      volume: Number.isFinite(volume) ? volume : 0,
      storageLocation: form.storageLocation,
    },
    assessment: form.assessment,
    defects: {
      defectType: form.defectType,
      severity: form.severity,
      affectedQuantity: Number.isFinite(affectedQuantity) ? affectedQuantity : 0,
      affectedVolume: Number.isFinite(affectedVolume) ? affectedVolume : 0,
      defectDescription: form.defectDescription.trim(),
      remarks: form.remarks.trim(),
    },
    evidence: form.evidence,
    stockType: base?.stockType ?? 'Processed timber',
    traceability: base?.traceability ?? {
      originalTreeId: '-',
      permitId: '-',
      logId: '-',
      productionOrderId: form.productionOrderId,
    },
    stock: base?.stock ?? {
      received: Number.isFinite(volume) ? volume : 0,
      processed: 0,
      reserved: 0,
      dispatched: 0,
      isolated: 0,
    },
    movements,
    updatedAt: timestamp,
  };
}

/** Available stock = received − processed − reserved − dispatched − isolated (never below 0). */
export function calculateAvailableStock(record: InspectionRecord): number {
  const { received, processed, reserved, dispatched, isolated } = record.stock;
  return Math.max(0, Math.round((received - processed - reserved - dispatched - isolated) * 100) / 100);
}

// ---------- Wizard form helpers ----------

/** Copies a production batch's details into the form (every field stays editable afterwards). */
export function applyBatchToForm(batch: ProductionBatchOption): Partial<InspectionFormData> {
  return {
    productionOrderId: batch.productionOrderId,
    productionBatchId: batch.productionBatchId,
    timberBatchId: batch.timberBatchId,
    species: batch.species,
    timberType: batch.timberType,
    dimensions: batch.dimensions,
    quantity: String(batch.quantity),
    volume: String(batch.volume),
    storageLocation: batch.storageLocation,
  };
}

/**
 * Picking "No significant defect" resets severity and affected amounts to zero (wireframe rule).
 * Picking a real defect from "none" starts at Minor severity; the inspector can change it.
 */
export function getDefectTypePatch(
  defectType: InspectionFormData['defectType'],
  current: Pick<InspectionFormData, 'defectType' | 'severity'>,
): Partial<InspectionFormData> {
  if (defectType === 'NONE') {
    return { defectType, severity: 'NONE', affectedQuantity: '0', affectedVolume: '0' };
  }
  const severity = current.defectType === 'NONE' || current.severity === 'NONE' ? 'MINOR' : current.severity;
  return { defectType, severity };
}

/** Stable text snapshot of the form, used to detect unsaved changes. Photos are compared by id. */
export function serializeForm(form: InspectionFormData): string {
  return JSON.stringify({ ...form, evidence: form.evidence.map((item) => item.id) });
}
