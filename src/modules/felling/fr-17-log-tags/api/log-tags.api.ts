import type {
  LogRecord,
  LogRecordCreateInput,
  LogRecordUpdateInput,
} from '../types/log-tags.types';

// Temporary mock data until the backend API is ready.
const MOCK_ITEMS: LogRecord[] = [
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

// Get all log records.
export async function listLogRecords(): Promise<LogRecord[]> {
  return [...MOCK_ITEMS];
}

// Create a new log record.
export async function createLogRecord(
  input: LogRecordCreateInput
): Promise<LogRecord> {
  const nextNumber =
  MOCK_ITEMS.reduce((max, item) => {
    const number = Number(item.logId.replace('LOG-', ''));
    return Math.max(max, number);
  }, 0) + 1;

  const newItem: LogRecord = {
    ...input,
    id: String(Date.now()),
    logId: `LOG-${String(nextNumber).padStart(3, '0')}`,
    qrStatus: 'GENERATED',
  };

  MOCK_ITEMS.push(newItem);

  return newItem;
}

// Update an existing log record.
export async function updateLogRecord(
  id: string,
  input: LogRecordUpdateInput
): Promise<LogRecord | undefined> {
  const index = MOCK_ITEMS.findIndex((item) => item.id === id);

  if (index === -1) {
    return undefined;
  }

  MOCK_ITEMS[index] = {
    ...MOCK_ITEMS[index],
    ...input,
  };

  return MOCK_ITEMS[index];
}