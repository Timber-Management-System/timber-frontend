import { api, USE_MOCK_API } from '@/shared/lib/api-client';

import type {
  AccountingConnectionConfig,
  AccountingExportWorkspace,
  AccountMapping,
  AccountMappingInput,
  ConnectionTestResult,
  ExportDownloadFormat,
  ExportRun,
} from '../types/accounting-export.types';
import { buildMockExportBlob } from './accounting-export.blob';
import {
  mockApproveRun,
  mockCreateMapping,
  mockGetWorkspace,
  mockRetryRun,
  mockRunExport,
  mockSaveConfig,
  mockTestConnection,
  mockToggleMappingStatus,
  mockUpdateMapping,
} from './accounting-export.mock';

// TODO (FR-48): confirm exact backend endpoints in docs/api/ when backend contract is published.
const ENDPOINT = '/finance/accounting-export'; // SDD 10.12
const DOWNLOAD_TIMEOUT_MS = 30_000;

function sanitizeFileName(raw: string | undefined, fallback: string): string {
  const cleaned = (raw ?? '')
    .replace(/[/\\]+/g, '_')
    .replace(/[\u0000-\u001F\u007F"<>:|?*]/g, '')
    .replace(/^\.+/, '')
    .trim();
  return cleaned || fallback;
}

function parseContentDispositionName(header: string | null): string | undefined {
  if (!header) return undefined;
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }
  const plainMatch = /filename="?([^";]+)"?/i.exec(header);
  return plainMatch?.[1];
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function getAccountingExportWorkspace(): Promise<AccountingExportWorkspace> {
  if (USE_MOCK_API) return mockGetWorkspace();
  return api.get<AccountingExportWorkspace>(ENDPOINT);
}

export async function saveConnectionConfig(
  config: AccountingConnectionConfig,
  actorName: string,
): Promise<AccountingConnectionConfig> {
  if (USE_MOCK_API) return mockSaveConfig(config, actorName);
  return api.put<AccountingConnectionConfig>(`${ENDPOINT}/connection`, config);
}

export async function testAccountingConnection(config: AccountingConnectionConfig): Promise<ConnectionTestResult> {
  if (USE_MOCK_API) return mockTestConnection(config);
  return api.post<ConnectionTestResult>(`${ENDPOINT}/connection/test`, config);
}

export async function runAccountingExport(
  config: AccountingConnectionConfig,
  actorName: string,
  actorId?: string,
  idempotencyKey?: string,
  overlapReason?: string,
): Promise<ExportRun> {
  if (USE_MOCK_API) return mockRunExport(config, actorName, actorId, idempotencyKey, overlapReason);
  return api.post<ExportRun>(`${ENDPOINT}/runs`, { ...config, idempotencyKey, overlapReason });
}

export async function retryAccountingExport(
  runId: string,
  actorName: string,
  actorId?: string,
  idempotencyKey?: string,
): Promise<ExportRun> {
  if (USE_MOCK_API) return mockRetryRun(runId, actorName, actorId, idempotencyKey);
  return api.post<ExportRun>(`${ENDPOINT}/runs/${encodeURIComponent(runId)}/retry`, { idempotencyKey });
}

export async function approveExportRun(
  runId: string,
  note: string,
  actorName: string,
  actorId?: string,
): Promise<ExportRun> {
  if (USE_MOCK_API) return mockApproveRun(runId, note, actorName, actorId);
  return api.post<ExportRun>(`${ENDPOINT}/runs/${encodeURIComponent(runId)}/approve`, { note });
}

export async function createAccountMapping(input: AccountMappingInput): Promise<AccountMapping> {
  if (USE_MOCK_API) return mockCreateMapping(input);
  return api.post<AccountMapping>(`${ENDPOINT}/mappings`, input);
}

export async function updateAccountMapping(id: string, input: AccountMappingInput): Promise<AccountMapping> {
  if (USE_MOCK_API) return mockUpdateMapping(id, input);
  return api.put<AccountMapping>(`${ENDPOINT}/mappings/${encodeURIComponent(id)}`, input);
}

/** BR-09: Account mappings are never deleted; they are deactivated or reactivated with a logged reason. */
export async function toggleAccountMappingStatus(id: string, reason: string): Promise<AccountMapping> {
  if (USE_MOCK_API) return mockToggleMappingStatus(id, reason);
  return api.post<AccountMapping>(`${ENDPOINT}/mappings/${encodeURIComponent(id)}/status-adjustment`, { reason });
}

/** Authenticated Blob download with optional format override, timeout, MIME check, and filename sanitization. */
export async function downloadExportRunFile(
  run: ExportRun,
  mappings: AccountMapping[],
  format?: ExportDownloadFormat,
): Promise<void> {
  if (typeof window === 'undefined') return;
  const ext: ExportDownloadFormat = format ?? (run.mode === 'API_SYNC' ? 'json' : 'csv');
  const fallbackName = `timbertrack-${sanitizeFileName(run.reference, 'export')}.${ext}`;

  if (USE_MOCK_API) {
    const { blob, fileName } = buildMockExportBlob(run, mappings, format);
    triggerBlobDownload(blob, sanitizeFileName(fileName, fallbackName));
    return;
  }

  const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
  const query = format ? `?format=${encodeURIComponent(format)}` : '';
  const accept = format === 'csv' ? 'text/csv' : format === 'json' ? 'application/json' : 'text/csv, application/json';
  const response = await fetch(`${baseUrl}${ENDPOINT}/runs/${encodeURIComponent(run.id)}/download${query}`, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: accept },
    signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`EXPORT_DOWNLOAD_FAILED_${response.status}`);
  }

  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  if (!contentType.includes('text/csv') && !contentType.includes('application/json')) {
    throw new Error('EXPORT_DOWNLOAD_UNEXPECTED_MIME');
  }

  const blob = await response.blob();
  const headerName = parseContentDispositionName(response.headers.get('content-disposition'));
  triggerBlobDownload(blob, sanitizeFileName(headerName ?? run.fileName, fallbackName));
}
