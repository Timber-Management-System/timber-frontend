
import { readMock, writeMock } from '@/shared/lib/mock-store';

import type {
  LogRecord,
  LogRecordCreateInput,
  LogRecordUpdateInput,
} from '../types/log-tags.types';

// Temporary mock data until the backend API is ready.
const STORAGE_KEY = 'fr-17-log-records';

const SEED_ITEMS: LogRecord[] = [
  {
    id: '1',
    logId: 'LOG-001',
    treeId: 'TREE-001',
    permitId: 'PER-001',
    length: 6.2,
    diameter: 35,
    qrStatus: 'GENERATED',
    remarks: '',
  },
  {
    id: '2',
    logId: 'LOG-002',
    treeId: 'TREE-001',
    permitId: 'PER-001',
    length: 5.8,
    diameter: 32,
    qrStatus: 'GENERATED',
    remarks: '',
  },
  {
    id: '3',
    logId: 'LOG-003',
    treeId: 'TREE-002',
    permitId: 'PER-002',
    length: 4.5,
    diameter: 28,
    qrStatus: 'PENDING',
    remarks: '',
  },
];

function getRecords(): LogRecord[] {
  return readMock(STORAGE_KEY, () => SEED_ITEMS);
}

// Get all log records.
export async function listLogRecords(): Promise<LogRecord[]> {
  return [...getRecords()];
}

// Create a new log record.
export async function createLogRecord(
  input: LogRecordCreateInput
): Promise<LogRecord> {
  const records = getRecords();

  const nextNumber =
    records.reduce((max, item) => {
      const number = Number(item.logId.replace('LOG-', ''));
      return Math.max(max, number);
    }, 0) + 1;

  const newItem: LogRecord = {
    ...input,
    id: String(Date.now()),
    logId: `LOG-${String(nextNumber).padStart(3, '0')}`,
    qrStatus: 'GENERATED',
  };

  writeMock(STORAGE_KEY, [newItem, ...records]);

  return newItem;
}

// Update an existing log record.
export async function updateLogRecord(
  id: string,
  input: LogRecordUpdateInput
): Promise<LogRecord | undefined> {
  const records = getRecords();
  const index = records.findIndex((item) => item.id === id);

  if (index === -1) {
    return undefined;
  }

  const updatedItem = {
    ...records[index],
    ...input,
  };

  const updatedRecords = [...records];
  updatedRecords[index] = updatedItem;

  writeMock(STORAGE_KEY, updatedRecords);

  return updatedItem;
}

export async function generateLogQR(
  id: string
): Promise<LogRecord | undefined> {
  const records = getRecords();
  const index = records.findIndex((item) => item.id === id);

  if (index === -1) {
    return undefined;
  }

  const updatedItem: LogRecord = {
    ...records[index],
    qrStatus: 'GENERATED',
  };

  const updatedRecords = [...records];
  updatedRecords[index] = updatedItem;

  writeMock(STORAGE_KEY, updatedRecords);

  return updatedItem;
}