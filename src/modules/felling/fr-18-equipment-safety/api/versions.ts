/**
 * The backend checks a record's version on every change (409 VERSION_CONFLICT when it is stale).
 * The screens work with ids only, so the API files remember the last version they saw for each record here.
 */
import { api } from '@/shared/lib/api-client';

const versions = new Map<string, number>();

/** Remembers the record's version and returns the record unchanged. */
export function rememberVersion<T extends { id: number; version: number }>(endpoint: string, record: T): T {
  versions.set(`${endpoint}/${record.id}`, record.version);
  return record;
}

/** The version to send with a change; read from the backend when this record has not been loaded yet. */
export async function versionOf(endpoint: string, id: string): Promise<number> {
  const known = versions.get(`${endpoint}/${id}`);
  if (known !== undefined) return known;
  const fresh = await api.get<{ id: number; version: number }>(`${endpoint}/${id}`);
  return rememberVersion(endpoint, fresh).version;
}
