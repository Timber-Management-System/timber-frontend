/** FR-11 · add / edit tree validation. Errors are i18n keys (show them with t(error)). */
import type { SurveyTree, SurveyTreeInput, TreeFormValues } from '../types/tree-survey.types';

export type TreeErrors = Partial<Record<keyof TreeFormValues, string>>;

function isPositiveNumber(value: string): boolean {
  return value.trim() !== '' && Number(value) > 0;
}

function isInRange(value: string, limit: number): boolean {
  return value.trim() !== '' && !Number.isNaN(Number(value)) && Math.abs(Number(value)) <= limit;
}

export function validateTree(values: TreeFormValues): TreeErrors {
  const errors: TreeErrors = {};
  if (!values.siteLotId) errors.siteLotId = 'validation.required';
  if (!values.species) errors.species = 'validation.required';
  if (!isPositiveNumber(values.girth)) errors.girth = 'validation.positiveNumber';
  if (!isPositiveNumber(values.height)) errors.height = 'validation.positiveNumber';
  if (!isInRange(values.latitude, 90)) errors.latitude = 'treeSurvey.errors.latitude';
  if (!isInRange(values.longitude, 180)) errors.longitude = 'treeSurvey.errors.longitude';
  return errors;
}

export function toTreeInput(values: TreeFormValues, siteLot: string): SurveyTreeInput {
  return {
    siteLotId: values.siteLotId,
    siteLot,
    species: values.species,
    girth: Number(values.girth),
    height: Number(values.height),
    latitude: Number(values.latitude),
    longitude: Number(values.longitude),
    photo: values.photo,
    notes: values.notes.trim(),
  };
}

export function toFormValues(tree: SurveyTree | null, siteLotId = ''): TreeFormValues {
  return {
    siteLotId: tree?.siteLotId ?? siteLotId,
    species: tree?.species ?? '',
    girth: tree ? String(tree.girth) : '',
    height: tree ? String(tree.height) : '',
    latitude: tree ? String(tree.latitude) : '',
    longitude: tree ? String(tree.longitude) : '',
    photo: tree?.photo ?? '',
    notes: tree?.notes ?? '',
  };
}
