
import type {
  ReplantingRecord,
  ReplantingCreateInput,
} from '../types/replanting.types';

import { USE_MOCK_API } from '@/shared/lib/api-client';
import {
  mockDelay,
  MockApiError,
  readMock,
  writeMock,
} from '@/shared/lib/mock-store';

// TODO: Add the actual endpoint after checking docs/api/.
const MOCK_KEY = 'replanting-records';

function seed(): ReplantingRecord[] {
  return [
    {
      id: 'RP-001',
      plantingDate: '2026-11-20',
      site: 'Site A',
      species: 'Teak',
      treeCount: 150,
      responsibleTeam: 'Team A',
      status: 'Completed',
    },
    {
      id: 'RP-002',
      plantingDate: '2026-11-21',
      site: 'Site B',
      species: 'Mahogany',
      treeCount: 100,
      responsibleTeam: 'Team B',
      status: 'In Progress',
    },
    {
      id: 'RP-003',
      plantingDate: '2026-11-22',
      site: 'Site C',
      species: 'Pine',
      treeCount: 200,
      responsibleTeam: 'Team C',
      status: 'Pending',
    },
  ];
}

const readRecords = () => readMock(MOCK_KEY, seed);

export async function listReplantingRecords(): Promise<ReplantingRecord[]> {
  if (!USE_MOCK_API) {
    throw new Error('Replanting API endpoint is not configured yet.');
  }

  await mockDelay();
  return readRecords();
}

export async function createReplantingRecord(
  input: ReplantingCreateInput
): Promise<ReplantingRecord> {
  if (!USE_MOCK_API) {
    throw new Error('Replanting API endpoint is not configured yet.');
  }

  await mockDelay();

  const records = readRecords();

  const nextNumber =
    records.reduce((max, record) => {
      const number = Number(record.id.replace('RP-', ''));
      return Number.isNaN(number) ? max : Math.max(max, number);
    }, 0) + 1;

  const newRecord: ReplantingRecord = {
    ...input,
    id: `RP-${String(nextNumber).padStart(3, '0')}`,
  };

  writeMock(MOCK_KEY, [newRecord, ...records]);

  return newRecord;
}

export async function getReplantingRecord(
  id: string
): Promise<ReplantingRecord | null> {
  if (!USE_MOCK_API) {
    throw new Error('Replanting API endpoint is not configured yet.');
  }

  await mockDelay();

  return readRecords().find((record) => record.id === id) ?? null;
}

export async function updateReplantingRecord(
  id: string,
  input: ReplantingCreateInput
): Promise<ReplantingRecord> {
  if (!USE_MOCK_API) {
    throw new Error('Replanting API endpoint is not configured yet.');
  }

  await mockDelay();

  const records = readRecords();
  const existing = records.find((record) => record.id === id);

  if (!existing) {
    throw new MockApiError('NOT_FOUND', 404);
  }

  const updatedRecord: ReplantingRecord = {
    ...existing,
    ...input,
  };

  writeMock(
    MOCK_KEY,
    records.map((record) =>
      record.id === id ? updatedRecord : record
    )
  );

  return updatedRecord;
}
