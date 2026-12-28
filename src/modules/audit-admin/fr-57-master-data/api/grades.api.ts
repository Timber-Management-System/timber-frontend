/**
 * FR-57 grades and grade rules: /master-data/grades and /master-data/grade-rules.
 * Sample data in the browser while NEXT_PUBLIC_USE_MOCK_API=true.
 * New limits apply only after another person approves them (BR-07); grades are deactivated, never deleted (BR-09).
 */
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type { Grade, GradeFailure, GradeInput, GradeRule, GradeRules } from '../types/grades.types';

const ENDPOINT = '/master-data/grades';
const RULES_ENDPOINT = '/master-data/grade-rules';
const MOCK_KEY = 'master-data-grades';
const RULES_KEY = 'master-data-grade-rules';

const sample = (id: number, code: string, name: string, appliesTo: Grade['appliesTo'], description: string): Grade => ({
  id,
  code,
  name,
  appliesTo,
  description,
  active: true,
  version: 0,
});

const seed = (): Grade[] => [
  sample(1, 'A', 'Grade A', 'SAWN_TIMBER', 'Clear, no splits, tight knots only'),
  sample(2, 'B', 'Grade B', 'SAWN_TIMBER', 'Small knots, minor wane allowed'),
  sample(3, 'C', 'Grade C', 'SAWN_TIMBER', 'Visible defects, utility use'),
  sample(4, 'R', 'Reject', 'SAWN_TIMBER', 'Not saleable - by-product or scrap'),
  sample(5, 'L1', 'Log class 1', 'RAW_LOGS', 'Diameter 40 cm or more, straight'),
];

const rule = (grade: string, values: number[], rotInsect: GradeRule['rotInsect']): GradeRule => {
  const [maxKnotsPerM, maxKnotSizeMm, maxSplitMm, maxWanePct, maxMoisturePct, priceFactor] = values;
  return { grade, maxKnotsPerM, maxKnotSizeMm, maxSplitMm, maxWanePct, rotInsect, maxMoisturePct, priceFactor };
};

const seedRules = (): GradeRules => ({
  current: {
    id: 1,
    mine: false,
    rules: [
      rule('A', [1, 15, 0, 0, 15, 1], 'NONE'),
      rule('B', [3, 30, 50, 10, 18, 0.85], 'NONE'),
      rule('C', [6, 50, 150, 25, 20, 0.65], 'SURFACE'),
      { grade: 'R', rotInsect: 'ANY' },
    ],
  },
});

export function gradeFailure(error: unknown): GradeFailure {
  const code =
    error instanceof MockApiError
      ? error.code
      : error instanceof ApiError
        ? (error.body as { code?: string } | undefined)?.code
        : undefined;
  return code === 'DUPLICATE_CODE' ||
    code === 'VERSION_CONFLICT' ||
    code === 'APPROVAL_PENDING' ||
    code === 'GRADE_RULES' ||
    code === 'INVALID_STATUS'
    ? code
    : 'generic';
}

export async function listGrades(): Promise<Grade[]> {
  if (!USE_MOCK_API) return api.get<Grade[]>(ENDPOINT);
  await mockDelay();
  const factors = new Map(readMock(RULES_KEY, seedRules).current.rules.map((r) => [r.grade, r.priceFactor]));
  return readMock(MOCK_KEY, seed).map((g) => ({ ...g, priceFactor: factors.get(g.code) }));
}

export async function saveGrade(input: GradeInput, id?: number): Promise<void> {
  if (!USE_MOCK_API) {
    if (id === undefined) await api.post(ENDPOINT, input);
    else await api.put(`${ENDPOINT}/${id}`, input);
    return;
  }
  await mockDelay();
  const all = readMock(MOCK_KEY, seed);
  if (id === undefined) {
    if (all.some((g) => g.code.toLowerCase() === input.code.toLowerCase())) {
      throw new MockApiError('DUPLICATE_CODE', 409);
    }
    const next = Math.max(0, ...all.map((g) => g.id)) + 1;
    writeMock(MOCK_KEY, [...all, { ...input, id: next, active: true, version: 0 }]);
    return;
  }
  writeMock(
    MOCK_KEY,
    all.map((g) => (g.id === id ? { ...g, ...input, active: input.active ?? g.active, version: g.version + 1 } : g)),
  );
}

export async function getGradeRules(): Promise<GradeRules> {
  if (!USE_MOCK_API) return api.get<GradeRules>(RULES_ENDPOINT);
  await mockDelay();
  return readMock(RULES_KEY, seedRules);
}

export async function submitGradeRules(rules: GradeRule[]): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(RULES_ENDPOINT, { rules });
    return;
  }
  await mockDelay();
  const state = readMock(RULES_KEY, seedRules);
  if (state.pending) throw new MockApiError('APPROVAL_PENDING', 409);
  writeMock(RULES_KEY, { ...state, pending: { id: state.current.id + 1, rules, mine: true } });
}

export async function approveGradeRules(id: number): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(`${RULES_ENDPOINT}/${id}/approve`, {});
    return;
  }
  await mockDelay();
  const state = readMock(RULES_KEY, seedRules);
  if (state.pending?.id !== id) throw new MockApiError('INVALID_STATUS', 409);
  writeMock(RULES_KEY, { current: { ...state.pending, mine: false } });
}

export async function rejectGradeRules(id: number, reason: string): Promise<void> {
  if (!USE_MOCK_API) {
    await api.post(`${RULES_ENDPOINT}/${id}/reject`, { reason });
    return;
  }
  await mockDelay();
  const state = readMock(RULES_KEY, seedRules);
  if (state.pending?.id !== id) throw new MockApiError('INVALID_STATUS', 409);
  writeMock(RULES_KEY, { current: state.current });
}
