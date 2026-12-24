/**
 * FR-29 pure helper functions: filtering, statistics, formatting, CSV and form validation.
 * No React, no side effects, so every function can be tested on its own later.
 *
 * Messages are English strings for now; they become i18n keys when the i18n library is chosen (WR-08).
 */
import type {
  AdjustmentField,
  MovementField,
  StockAdjustmentFormValues,
  StockAdjustmentType,
  StockCategory,
  StockFilters,
  StockGrade,
  StockInformation,
  StockLocation,
  StockRecord,
  StockStats,
  StockStatus,
  StockSummary,
  StockType,
  ValidationErrors,
  StockMovementFormValues,
} from '../types';

/* ---------- Labels (internal value -> display text) ---------- */

export const STOCK_TYPE_LABELS: Record<StockType, string> = {
  RAW_LOG: 'Raw Log',
  WORK_IN_PROGRESS: 'Work-in-Progress',
  FINISHED_TIMBER: 'Finished Timber',
};

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  AVAILABLE: 'Available',
  RESERVED: 'Reserved',
  PROCESSING: 'Processing',
  PENDING: 'Pending',
  LOW_STOCK: 'Low Stock',
};

export const STOCK_GRADE_LABELS: Record<StockGrade, string> = {
  A: 'Grade A',
  B: 'Grade B',
  C: 'Grade C',
  NOT_GRADED: 'Not Graded',
};

export const ADJUSTMENT_TYPE_LABELS: Record<StockAdjustmentType, string> = {
  COUNT_CORRECTION: 'Stock count correction',
  DAMAGE_WRITE_OFF: 'Damage / write-off (demo option)',
  FOUND_STOCK: 'Found stock (demo option)',
};

export const STOCK_TYPES: StockType[] = ['RAW_LOG', 'WORK_IN_PROGRESS', 'FINISHED_TIMBER'];
export const STOCK_STATUSES: StockStatus[] = ['AVAILABLE', 'RESERVED', 'PROCESSING', 'PENDING', 'LOW_STOCK'];
export const STOCK_GRADES: StockGrade[] = ['A', 'B', 'C', 'NOT_GRADED'];
export const ADJUSTMENT_TYPES: StockAdjustmentType[] = ['COUNT_CORRECTION', 'DAMAGE_WRITE_OFF', 'FOUND_STOCK'];

export const formatStockType = (type: StockType): string => STOCK_TYPE_LABELS[type];
export const formatStockStatus = (status: StockStatus): string => STOCK_STATUS_LABELS[status];
/** Grade as shown in the table: 'A', 'B', 'C' or 'Not Graded'. */
export const formatGrade = (grade: StockGrade): string => (grade === 'NOT_GRADED' ? 'Not Graded' : grade);

/* ---------- Number helpers & formatting ---------- */

/** Rounds to 2 decimals so m³ sums do not show floating-point noise (0.1 + 0.2). */
export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

export const formatVolume = (value: number): string =>
  `${round2(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m³`;

/** Same as formatVolume without the unit (for table cells that show the unit on a second line). */
export const formatVolumeNumber = (value: number): string =>
  round2(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatQuantity = (value: number): string => value.toLocaleString('en-US');

/** '8 minutes ago' text for the mock "last updated" age. */
export function formatUpdatedAgo(minutesAgo: number): string {
  if (minutesAgo < 1) return 'just now';
  if (minutesAgo < 60) return `${minutesAgo} minute${minutesAgo === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutesAgo / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 'YYYY-MM-DDTHH:mm' -> '22 May 2025 · 09:42'. Plain string parsing, so there is no timezone drift. */
export function formatTimestamp(timestamp: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(timestamp);
  if (!match) return timestamp;
  const [, year, month, day, hour, minute] = match;
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year} · ${hour}:${minute}`;
}

/** Current local time as 'YYYY-MM-DDTHH:mm'. Call from event handlers only (never while rendering). */
export function nowTimestamp(date: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`;
}

/* ---------- Availability ---------- */

export const getReservedVolume = (record: StockRecord): number => round2(record.reservedVolume);

/** Available volume = total − reserved, never below zero. */
export const getAvailableVolume = (record: StockRecord): number =>
  Math.max(0, round2(record.volume - record.reservedVolume));

export const getAvailableQuantity = (record: StockRecord): number =>
  Math.max(0, record.quantity - record.reservedQuantity);

/* ---------- Search & filters ---------- */

export const DEFAULT_FILTERS: StockFilters = {
  search: '',
  type: 'ALL',
  species: 'ALL',
  grade: 'ALL',
  locationId: 'ALL',
  status: 'ALL',
};

/** Matches item code, batch ID, species, timber type and related log ID (case-insensitive). */
export function searchStock(records: StockRecord[], query: string): StockRecord[] {
  const term = query.trim().toLowerCase();
  if (!term) return records;
  return records.filter((record) =>
    [record.itemCode, record.batchId, record.species, record.timberType, record.relatedLogId]
      .filter((value): value is string => Boolean(value))
      .some((value) => value.toLowerCase().includes(term)),
  );
}

export const filterByType = (records: StockRecord[], type: StockType | 'ALL'): StockRecord[] =>
  type === 'ALL' ? records : records.filter((record) => record.type === type);

export const filterBySpecies = (records: StockRecord[], species: string): StockRecord[] =>
  species === 'ALL' ? records : records.filter((record) => record.species === species);

export const filterByGrade = (records: StockRecord[], grade: StockGrade | 'ALL'): StockRecord[] =>
  grade === 'ALL' ? records : records.filter((record) => record.grade === grade);

export const filterByLocation = (records: StockRecord[], locationId: string): StockRecord[] =>
  locationId === 'ALL' ? records : records.filter((record) => record.locationId === locationId);

export const filterByStatus = (records: StockRecord[], status: StockStatus | 'ALL'): StockRecord[] =>
  status === 'ALL' ? records : records.filter((record) => record.status === status);

/** All six filters together (AND). The category tab is applied separately. */
export function applyFilters(records: StockRecord[], filters: StockFilters): StockRecord[] {
  return filterByStatus(
    filterByLocation(
      filterByGrade(
        filterBySpecies(filterByType(searchStock(records, filters.search), filters.type), filters.species),
        filters.grade,
      ),
      filters.locationId,
    ),
    filters.status,
  );
}

export const applyCategory = (records: StockRecord[], category: StockCategory): StockRecord[] =>
  filterByType(records, category);

/** Sorted unique species found in the data (filter options come from the data, not a hard-coded list). */
export const getSpeciesOptions = (records: StockRecord[]): string[] =>
  Array.from(new Set(records.map((record) => record.species))).sort((a, b) => a.localeCompare(b));

export const countFilters = (filters: StockFilters): number =>
  [
    filters.search.trim() !== '',
    filters.type !== 'ALL',
    filters.species !== 'ALL',
    filters.grade !== 'ALL',
    filters.locationId !== 'ALL',
    filters.status !== 'ALL',
  ].filter(Boolean).length;

/* ---------- Statistics ---------- */

const sum = (records: StockRecord[], pick: (record: StockRecord) => number): number =>
  records.reduce((total, record) => total + pick(record), 0);

/** A line whose pieces are not counted still counts as one item. */
const pieces = (record: StockRecord): number => record.quantity || 1;

/** Dashboard cards. Derived from the whole dataset (not from the active filters). */
export function calculateStats(records: StockRecord[]): StockStats {
  const raw = filterByType(records, 'RAW_LOG');
  const wip = filterByType(records, 'WORK_IN_PROGRESS');
  const finished = filterByType(records, 'FINISHED_TIMBER');
  return {
    rawLogCount: sum(raw, pieces),
    rawLogVolume: round2(sum(raw, (r) => r.volume)),
    wipBatchCount: wip.length,
    wipVolume: round2(sum(wip, (r) => r.volume)),
    finishedVolume: round2(sum(finished, (r) => r.volume)),
    finishedItemCount: sum(finished, pieces),
    reservedVolume: round2(sum(records, (r) => r.reservedVolume)),
    reservedRecordCount: records.filter((r) => r.reservedVolume > 0).length,
  };
}

export function calculateSummary(records: StockRecord[]): StockSummary {
  const totalVolume = round2(sum(records, (r) => r.volume));
  const reservedVolume = round2(sum(records, (r) => r.reservedVolume));
  const totalQuantity = sum(records, (r) => r.quantity);
  const reservedQuantity = sum(records, (r) => r.reservedQuantity);
  return {
    total: { quantity: totalQuantity, volume: totalVolume },
    reserved: { quantity: reservedQuantity, volume: reservedVolume },
    available: { quantity: totalQuantity - reservedQuantity, volume: round2(totalVolume - reservedVolume) },
  };
}

/** Mock "Stock information" block of the drawer. Fixed ratios per stock type, so values stay stable. */
export function getStockInformation(record: StockRecord): StockInformation {
  const processedRatio: Record<StockType, number> = { RAW_LOG: 0.2, WORK_IN_PROGRESS: 0.35, FINISHED_TIMBER: 0 };
  const dispatchedRatio: Record<StockType, number> = { RAW_LOG: 0, WORK_IN_PROGRESS: 0, FINISHED_TIMBER: 0.1 };
  const dispatched = round2(record.volume * dispatchedRatio[record.type]);
  return {
    received: round2(record.volume + dispatched),
    processed: round2(record.volume * processedRatio[record.type]),
    reserved: getReservedVolume(record),
    dispatched,
    available: getAvailableVolume(record),
  };
}

/* ---------- CSV export ---------- */

const CSV_HEADERS = [
  'Item Code',
  'Stock Type',
  'Species',
  'Grade',
  'Size',
  'Location',
  'Quantity',
  'Total Volume (m³)',
  'Available Volume (m³)',
  'Reserved Volume (m³)',
  'Status',
];

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function generateCsv(records: StockRecord[], locations: StockLocation[]): string {
  const locationName = new Map(locations.map((location) => [location.id, location.name]));
  const rows = records.map((record) =>
    [
      record.itemCode,
      formatStockType(record.type),
      record.species,
      formatGrade(record.grade),
      record.size,
      locationName.get(record.locationId) ?? record.locationId,
      record.quantity,
      record.volume.toFixed(2),
      getAvailableVolume(record).toFixed(2),
      getReservedVolume(record).toFixed(2),
      formatStockStatus(record.status),
    ]
      .map(csvCell)
      .join(','),
  );
  // BOM so Excel reads the × and Ø characters correctly.
  return `\uFEFF${[CSV_HEADERS.map(csvCell).join(','), ...rows].join('\r\n')}`;
}

export function exportFileName(date: Date = new Date()): string {
  return `stock-overview-${nowTimestamp(date).slice(0, 10)}.csv`;
}

/* ---------- Validation ---------- */

/** Accepts plain decimal text only ('12', '3.5', '-2'); rejects '', '1e3', '2 m³'. */
function parseNumber(text: string): number | null {
  const trimmed = text.trim();
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return null;
  return Number(trimmed);
}

export const parseQuantity = (text: string): number | null => {
  const value = parseNumber(text);
  return value !== null && Number.isInteger(value) ? value : null;
};

export const parseVolume = parseNumber;

/**
 * Stock movement checks (BR-05: no negative stock). Only AVAILABLE stock may move, never reserved.
 * The shared BR-05 file is still empty, so the same rule is applied here until it exists.
 */
export function validateMovement(
  values: StockMovementFormValues,
  record: StockRecord | undefined,
  locations: StockLocation[],
): ValidationErrors<MovementField> {
  const errors: ValidationErrors<MovementField> = {};
  if (!record) {
    errors.itemId = 'Select an inventory item.';
    return errors;
  }
  const availableQty = getAvailableQuantity(record);
  const availableVol = getAvailableVolume(record);

  if (!values.destinationLocationId) {
    errors.destinationLocationId = 'Select a destination location.';
  } else if (!locations.some((l) => l.id === values.destinationLocationId)) {
    errors.destinationLocationId = 'Select a registered storage location.';
  } else if (values.destinationLocationId === record.locationId) {
    errors.destinationLocationId = 'Destination must be different from the source location.';
  }

  const counted = record.quantity > 0; // pieces are optional: stock is measured by volume
  const quantity = counted ? parseQuantity(values.quantity) : null;
  if (!counted) {
    // nothing to check
  } else if (quantity === null || quantity <= 0) {
    errors.quantity = 'Enter a whole number greater than 0.';
  } else if (quantity > availableQty) {
    errors.quantity = `Only ${formatQuantity(availableQty)} available (reserved stock cannot be moved).`;
  }

  const volume = parseVolume(values.volume);
  if (volume === null || volume <= 0) {
    errors.volume = 'Enter a volume greater than 0.';
  } else if (round2(volume) > availableVol) {
    errors.volume = `Only ${formatVolume(availableVol)} available (reserved stock cannot be moved).`;
  }

  // A transfer must not leave pieces without volume, or volume without pieces.
  if (!errors.quantity && !errors.volume && quantity !== null && volume !== null) {
    if (quantity === availableQty && round2(volume) !== availableVol) {
      errors.volume = `Moving all available pieces requires moving all available volume (${formatVolume(availableVol)}).`;
    } else if (round2(volume) === availableVol && quantity !== availableQty) {
      errors.quantity = `Moving all available volume requires moving all available pieces (${formatQuantity(availableQty)}).`;
    }
  }

  if (values.remarks.trim().length < 3) {
    errors.remarks = 'Add a clear reason for this movement.';
  }
  return errors;
}

/** Stock adjustment checks. A valid request is only queued; it never changes stock values. */
export function validateAdjustment(
  values: StockAdjustmentFormValues,
  record: StockRecord | undefined,
): ValidationErrors<AdjustmentField> {
  const errors: ValidationErrors<AdjustmentField> = {};
  if (!record) {
    errors.itemId = 'Select an inventory item.';
    return errors;
  }
  if (!ADJUSTMENT_TYPES.includes(values.type)) errors.type = 'Select an adjustment type.';

  const counted = record.quantity > 0;
  const quantity = counted ? parseQuantity(values.quantity) : null;
  const volume = parseVolume(values.volume);

  if (counted && (quantity === null || quantity === 0)) {
    errors.quantity = 'Enter a whole number other than 0 (negative reduces stock).';
  }
  if (volume === null || volume === 0) {
    errors.volume = 'Enter a volume other than 0 (negative reduces stock).';
  }

  if (!counted && !errors.volume && volume !== null) {
    if (values.type === 'DAMAGE_WRITE_OFF' && volume > 0) {
      errors.volume = 'A write-off must reduce stock (use a negative number).';
    } else if (values.type === 'FOUND_STOCK' && volume < 0) {
      errors.volume = 'Found stock must increase stock (use a positive number).';
    } else if (round2(record.volume + volume) < record.reservedVolume) {
      errors.volume = `Volume cannot fall below the reserved volume (${formatVolume(record.reservedVolume)}).`;
    }
  } else if (!errors.quantity && !errors.volume && quantity !== null && volume !== null) {
    if (Math.sign(quantity) !== Math.sign(volume)) {
      errors.volume = 'Quantity and volume must both increase or both decrease stock.';
    } else if (values.type === 'DAMAGE_WRITE_OFF' && quantity > 0) {
      errors.quantity = 'A write-off must reduce stock (use a negative number).';
    } else if (values.type === 'FOUND_STOCK' && quantity < 0) {
      errors.quantity = 'Found stock must increase stock (use a positive number).';
    } else if (record.quantity + quantity < record.reservedQuantity) {
      errors.quantity = `Stock cannot fall below the reserved quantity (${formatQuantity(record.reservedQuantity)}).`;
    } else if (round2(record.volume + volume) < record.reservedVolume) {
      errors.volume = `Volume cannot fall below the reserved volume (${formatVolume(record.reservedVolume)}).`;
    }
  }

  if (values.reason.trim().length < 3) errors.reason = 'Add a clear reason for this adjustment.';
  return errors;
}

export const hasErrors = (errors: object): boolean => Object.keys(errors).length > 0;
