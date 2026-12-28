/**
 * FR-57 tax rates: /master-data/tax-rates. Sample data in the browser while NEXT_PUBLIC_USE_MOCK_API=true.
 * A new rate waits for another person's approval (BR-07); approved rates are never edited or deleted (BR-09).
 */
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type { TaxFailure, TaxRate, TaxRateInput } from '../types/tax-rates.types';

const ENDPOINT = '/master-data/tax-rates';
const MOCK_KEY = 'master-data-tax-rates';

const seed = (): TaxRate[] => [
  {
    id: 1,
    code: 'VAT18',
    name: 'Value added tax',
    taxType: 'VAT',
    ratePct: 18,
    appliesTo: 'LOCAL_SALES',
    effectiveFrom: '2024-01-01',
    status: 'ACTIVE',
    mine: false,
  },
];

export function taxFailure(error: unknown): TaxFailure {
  const code =
    error instanceof MockApiError
      ? error.code
      : error instanceof ApiError
        ? (error.body as { code?: string } | undefined)?.code
        : undefined;
  return code === 'DUPLICATE_CODE' || code === 'TAX_RATE_DATE' || code === 'INVALID_STATUS' ? code : 'generic';
}

export async function listTaxRates(): Promise<TaxRate[]> {
  if (!USE_MOCK_API) return api.get<TaxRate[]>(ENDPOINT);
  await mockDelay();
  return readMock(MOCK_KEY, seed);
}

export async function createTaxRate(input: TaxRateInput): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(ENDPOINT, input);
    return;
  }
  await mockDelay();
  const all = readMock(MOCK_KEY, seed);
  if (all.some((r) => r.status !== 'REJECTED' && r.code.toLowerCase() === input.code.toLowerCase())) {
    throw new MockApiError('DUPLICATE_CODE', 409);
  }
  const id = Math.max(0, ...all.map((r) => r.id)) + 1;
  writeMock(MOCK_KEY, [{ ...input, id, status: 'PENDING', mine: true } satisfies TaxRate, ...all]);
}

export async function approveTaxRate(id: number): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(`${ENDPOINT}/${id}/approve`, {});
    return;
  }
  await mockDelay();
  const all = readMock(MOCK_KEY, seed);
  const rate = all.find((r) => r.id === id);
  if (!rate || rate.status !== 'PENDING') throw new MockApiError('INVALID_STATUS', 409);
  const status = rate.effectiveFrom > companyToday() ? 'SCHEDULED' : 'ACTIVE';
  writeMock(
    MOCK_KEY,
    all.map((r) => {
      if (r.id === id) return { ...r, status };
      const replaced = r.taxType === rate.taxType && r.appliesTo === rate.appliesTo && r.status === 'ACTIVE';
      return replaced ? { ...r, effectiveTo: addDays(rate.effectiveFrom, -1) } : r;
    }),
  );
}

export async function rejectTaxRate(id: number, reason: string): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(`${ENDPOINT}/${id}/reject`, { reason });
    return;
  }
  await mockDelay();
  writeMock(
    MOCK_KEY,
    readMock(MOCK_KEY, seed).map((r) => (r.id === id ? { ...r, status: 'REJECTED', decisionNote: reason } : r)),
  );
}
