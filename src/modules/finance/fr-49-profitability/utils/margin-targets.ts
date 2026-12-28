/** S-28.7 form rules (pure), the same ones the backend applies when the targets are saved. */
export interface TargetForm {
  target: string;
  minimum: string;
  warnWithin: string;
  /** Species id to its own target; empty means the company target. */
  species: Record<number, string>;
}

export type TargetError = 'percent' | 'aboveTarget' | 'belowMinimum' | 'points';

/** An empty box means "not set". */
export const toPct = (value: string): number | undefined => (value.trim() === '' ? undefined : Number(value));

const between = (value: string, max: number) =>
  value.trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= max;

/** The fields that are wrong, by field key (`species-<id>` for a species box). Empty when the form is fine. */
export function targetErrors(form: TargetForm): Record<string, TargetError> {
  const errors: Record<string, TargetError> = {};
  if (!between(form.target, 100)) errors.target = 'percent';
  if (!between(form.minimum, 100)) errors.minimum = 'percent';
  else if (!errors.target && Number(form.minimum) > Number(form.target)) errors.minimum = 'aboveTarget';
  if (form.warnWithin.trim() !== '' && !between(form.warnWithin, 50)) errors.warnWithin = 'points';
  for (const [id, value] of Object.entries(form.species)) {
    if (value.trim() === '') continue;
    if (!between(value, 100)) errors[`species-${id}`] = 'percent';
    else if (!errors.minimum && Number(value) < Number(form.minimum)) errors[`species-${id}`] = 'belowMinimum';
  }
  return errors;
}
