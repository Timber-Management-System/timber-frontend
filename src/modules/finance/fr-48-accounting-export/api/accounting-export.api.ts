import { api, USE_MOCK_API } from '@/shared/lib/api-client';

import type {
  AccountingConnectionConfig,
  AccountingExportWorkspace,
  AccountMapping,
  AccountMappingInput,
  ConnectionTestResult,
  ExportRun,
} from '../types/accounting-export.types';
import {
  buildMockExportBlob,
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
const ENDPOINT = '/finance/fr48-accounting-export';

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

export async function runAccountingExport(config: AccountingConnectionConfig, actorName: string): Promise<ExportRun> {
  if (USE_MOCK_API) return mockRunExport(config, actorName);
  return api.post<ExportRun>(`${ENDPOINT}/runs`, config);
}

export async function retryAccountingExport(runId: string, actorName: string): Promise<ExportRun> {
  if (USE_MOCK_API) return mockRetryRun(runId, actorName);
  return api.post<ExportRun>(`${ENDPOINT}/runs/${runId}/retry`);
}

export async function approveExportRun(runId: string, note: string, actorName: string): Promise<ExportRun> {
  if (USE_MOCK_API) return mockApproveRun(runId, note, actorName);
  return api.post<ExportRun>(`${ENDPOINT}/runs/${runId}/approve`, { note });
}

export async function createAccountMapping(input: AccountMappingInput): Promise<AccountMapping> {
  if (USE_MOCK_API) return mockCreateMapping(input);
  return api.post<AccountMapping>(`${ENDPOINT}/mappings`, input);
}

export async function updateAccountMapping(id: string, input: AccountMappingInput): Promise<AccountMapping> {
  if (USE_MOCK_API) return mockUpdateMapping(id, input);
  return api.put<AccountMapping>(`${ENDPOINT}/mappings/${id}`, input);
}

/** BR-09: Account mappings are never deleted; they are deactivated or reactivated with a logged reason. */
export async function toggleAccountMappingStatus(id: string, reason: string): Promise<AccountMapping> {
  if (USE_MOCK_API) return mockToggleMappingStatus(id, reason);
  return api.post<AccountMapping>(`${ENDPOINT}/mappings/${id}/status-adjustment`, { reason });
}

export function downloadExportRunFile(run: ExportRun, mappings: AccountMapping[]): void {
  if (typeof window === 'undefined') return;
  if (!USE_MOCK_API) {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL ?? '';
    window.open(`${baseUrl}${ENDPOINT}/runs/${run.id}/download`, '_blank', 'noopener,noreferrer');
    return;
  }
  const { blob, fileName } = buildMockExportBlob(run, mappings);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
