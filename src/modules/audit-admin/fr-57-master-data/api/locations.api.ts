/**
 * FR-57 storage locations: FR-30's endpoints (/inventory/stock-by-location). Sample data in the browser while
 * NEXT_PUBLIC_USE_MOCK_API=true. No delete (BR-09): a location is deactivated.
 */
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type { LocationFailure, LocationInput, StorageLocation } from '../types/locations.types';

import { toLocations, type LocationDto, type LocationStockDto } from './locations-mapper';

export { withDescendants } from './locations-mapper';

const ENDPOINT = '/inventory/stock-by-location/locations';
const STOCK = '/inventory/stock-by-location';
const MOCK_KEY = 'master-data-locations';

export function locationFailure(error: unknown): LocationFailure {
  const code =
    error instanceof MockApiError
      ? error.code
      : error instanceof ApiError
        ? (error.body as { code?: string } | undefined)?.code
        : undefined;
  return code === 'DUPLICATE_LOCATION_CODE' ||
    code === 'LOCATION_IN_USE' ||
    code === 'INVALID_PARENT' ||
    code === 'VERSION_CONFLICT'
    ? code
    : 'generic';
}

const sample = (id: number, code: string, name: string, type: string, parentId: number | null, inUseM3: number) => ({
  id,
  code,
  name,
  type,
  parentId,
  capacityM3: type === 'MILL' ? null : 60,
  inUseM3,
  active: true,
  version: 0,
});

const seed = (): StorageLocation[] => [
  sample(1, 'YA', 'Yard A', 'YARD', null, 162),
  sample(2, 'YA-3', 'Yard A – Bay 3', 'BAY', 1, 48),
  sample(3, 'ST-1', 'Store 1', 'WAREHOUSE', null, 68),
  sample(4, 'R17', 'Rack 17', 'RACK', 3, 47),
  sample(5, 'SM1', 'Sawmill 1 (WIP)', 'MILL', null, 36),
];

export async function listLocations(): Promise<StorageLocation[]> {
  if (!USE_MOCK_API) {
    const [rows, stock] = await Promise.all([api.list<LocationDto>(ENDPOINT), api.get<LocationStockDto[]>(STOCK)]);
    return toLocations(rows, stock);
  }
  await mockDelay();
  return readMock(MOCK_KEY, seed);
}

/** Add a location, or change one. Only the changed parent and capacity are sent; 0 removes them. */
export async function saveLocation(input: LocationInput, existing?: StorageLocation): Promise<void> {
  if (!USE_MOCK_API) {
    const parent = !existing || input.parentId !== existing.parentId ? { parentId: input.parentId ?? 0 } : {};
    const capacity = !existing || input.capacityM3 !== existing.capacityM3 ? { capacityM3: input.capacityM3 ?? 0 } : {};
    const body = { name: input.name, type: input.type, ...parent, ...capacity };
    if (existing) await api.put(`${ENDPOINT}/${existing.id}`, { ...body, version: existing.version });
    else await api.post(ENDPOINT, { ...body, code: input.code });
    return;
  }
  await mockDelay();
  const all = readMock(MOCK_KEY, seed);
  if (!existing && all.some((l) => l.code.toLowerCase() === input.code.toLowerCase())) {
    throw new MockApiError('DUPLICATE_LOCATION_CODE', 409);
  }
  const next = existing
    ? all.map((l) => (l.id === existing.id ? { ...l, ...input, code: l.code, version: l.version + 1 } : l))
    : [...all, { ...input, id: Math.max(0, ...all.map((l) => l.id)) + 1, inUseM3: 0, active: true, version: 0 }];
  writeMock(MOCK_KEY, next);
}

export async function setLocationActive(location: StorageLocation, active: boolean): Promise<void> {
  if (!USE_MOCK_API) {
    await api.put(`${ENDPOINT}/${location.id}`, { active, version: location.version });
    return;
  }
  await mockDelay();
  const all = readMock(MOCK_KEY, seed);
  if (!active && (location.inUseM3 > 0 || all.some((l) => l.parentId === location.id && l.active))) {
    throw new MockApiError('LOCATION_IN_USE', 409);
  }
  writeMock(
    MOCK_KEY,
    all.map((l) => (l.id === location.id ? { ...l, active, version: l.version + 1 } : l)),
  );
}
