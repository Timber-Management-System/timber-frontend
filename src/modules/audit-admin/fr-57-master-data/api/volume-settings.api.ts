/**
 * FR-57 volume & calculation settings: backend calls. Components never call fetch directly.
 *
 * While NEXT_PUBLIC_USE_MOCK_API=true the functions use sample data kept in the browser
 * (src/shared/lib/mock-store.ts). Replace ENDPOINT with the real path from the backend contract
 * (docs/api/): don't invent it. The backend must also refuse a change to a locked field (BR-13).
 */
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import { LOCKED_FIELDS, type VolumeSettings, type VolumeSettingsInput } from '../types/volume-settings.types';

const ENDPOINT = '/master-data/volume-settings'; // TODO: real path from docs/api/
const MOCK_KEY = 'master-data-volume-settings';

/** SAMPLE values for development only: logs already exist, so the method is locked. */
const seed = (): VolumeSettings => ({
  method: 'SMALIAN',
  barkBasis: 'UNDER_BARK',
  volumeUnit: 'M3_CFT',
  diameterUnit: 'CM',
  byProductsCountAs: 'BY_PRODUCT',
  lockedSince: '2026-07-02T08:30:00.000Z',
  approvedBy: 'Company Owner',
  updatedAt: '2026-07-01T10:00:00.000Z',
  updatedBy: 'System Administrator',
});

export async function getVolumeSettings(): Promise<VolumeSettings> {
  if (!USE_MOCK_API) return api.get<VolumeSettings>(ENDPOINT);
  await mockDelay(200);
  return readMock(MOCK_KEY, seed);
}

/** Saves the settings. Throws VOLUME_SETTINGS_LOCKED when a locked field changes after the first log. */
export async function saveVolumeSettings(input: VolumeSettingsInput, userName: string): Promise<VolumeSettings> {
  if (!USE_MOCK_API) return api.put<VolumeSettings>(ENDPOINT, input);
  await mockDelay(300);
  const current = readMock(MOCK_KEY, seed);
  if (current.lockedSince && LOCKED_FIELDS.some((field) => input[field] !== current[field])) {
    throw new MockApiError('VOLUME_SETTINGS_LOCKED', 409);
  }
  const next: VolumeSettings = {
    ...current,
    ...input,
    updatedAt: new Date().toISOString(),
    updatedBy: userName,
  };
  writeMock(MOCK_KEY, next);
  return next;
}
