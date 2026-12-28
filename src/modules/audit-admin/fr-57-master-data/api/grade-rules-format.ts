/** How grade limits are worded and matched; kept apart from the API calls so it can be tested alone. */
import type { Grade, GradeRule } from '../types/grades.types';

export const LIMIT_FIELDS = [
  'maxKnotsPerM',
  'maxKnotSizeMm',
  'maxSplitMm',
  'maxWanePct',
  'rotInsect',
  'maxMoisturePct',
  'priceFactor',
] as const;

export type LimitField = (typeof LIMIT_FIELDS)[number];

/** The i18n key (and value) for one cell of the rules table. */
export function limitText(rule: GradeRule | undefined, field: LimitField): { key?: string; value?: string } {
  if (field === 'priceFactor') {
    if (rule?.priceFactor !== undefined) return { value: rule.priceFactor.toFixed(2) };
    return rule?.grade === 'R' ? { key: 'masterData.grades.limit.byProduct' } : { value: '-' };
  }
  if (field === 'rotInsect') return { key: `masterData.grades.rot.${rule?.rotInsect ?? 'ANY'}` };
  const value = rule?.[field];
  if (value === undefined) return { key: 'masterData.grades.limit.any' };
  if (value === 0) return { key: 'masterData.grades.limit.none' };
  return { key: `masterData.grades.limit.${field}`, value: String(value) };
}

/** Species and quality inspections call the reject grade by its name, not by its code. */
export function speciesGradeValue(grade: Pick<Grade, 'code'>): string {
  return grade.code === 'R' ? 'Reject' : grade.code;
}

/** The rule of an inspection grade ('A', 'B', 'C' or 'REJECTED'). */
export function ruleOf(rules: GradeRule[], inspectionGrade: string): GradeRule | undefined {
  const code = inspectionGrade === 'REJECTED' ? 'R' : inspectionGrade;
  return rules.find((r) => r.grade === code);
}

export function changedFields(current: GradeRule | undefined, proposed: GradeRule): LimitField[] {
  return LIMIT_FIELDS.filter((f) => current?.[f] !== proposed[f]);
}
