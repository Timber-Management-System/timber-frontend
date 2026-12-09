import type { TransportPermitFormValues, TransportPermitInput } from '../types/transport-permit.types';

export type FieldErrors<T> = Partial<Record<keyof T, string>>;
type Field = keyof TransportPermitFormValues;

export const STEP_FIELDS: Field[][] = [
  ['permitId', 'parentFellingPermit', 'tripOrConsignmentRef', 'deliveryNoteRef', 'scheduledTripsCount'],
  ['volumeM3', 'vehicleAndRoute', 'expiryDate'],
  [],
];

export const DRAFT_FIELDS: Field[] = ['permitId', 'parentFellingPermit'];

/**
 * Returns translation keys (transportPermit.error.*), not text: the form shows t(key).
 * `today` lets the check reject an expiry date in the past.
 */
export function validateTransportPermit(
  values: TransportPermitFormValues,
  fields: Field[] = STEP_FIELDS.flat(),
  remainingQuotaM3?: number,
  today?: string,
): FieldErrors<TransportPermitFormValues> {
  const errors: FieldErrors<TransportPermitFormValues> = {};
  const checks = (field: Field) => fields.includes(field);

  if (checks('permitId') && !values.permitId.trim()) {
    errors.permitId = 'transportPermit.error.required';
  }
  if (checks('parentFellingPermit') && !values.parentFellingPermit.trim()) {
    errors.parentFellingPermit = 'transportPermit.error.required';
  }
  if (checks('tripOrConsignmentRef') && !values.tripOrConsignmentRef.trim()) {
    errors.tripOrConsignmentRef = 'transportPermit.error.required';
  }
  if (checks('deliveryNoteRef') && !values.deliveryNoteRef.trim()) {
    errors.deliveryNoteRef = 'transportPermit.error.deliveryNote';
  }
  if (checks('scheduledTripsCount') && values.scope === 'PER_CONSIGNMENT') {
    const count = Number(values.scheduledTripsCount);
    if (!values.scheduledTripsCount.trim() || !Number.isInteger(count) || count < 2) {
      errors.scheduledTripsCount = 'transportPermit.error.trips';
    }
  }
  if (checks('volumeM3')) {
    const volRaw = values.volumeM3.replace(/m³|m3/gi, '').trim();
    const vol = Number(volRaw);
    if (!volRaw) {
      errors.volumeM3 = 'transportPermit.error.required';
    } else if (!Number.isFinite(vol) || vol <= 0) {
      errors.volumeM3 = 'transportPermit.error.volume';
    } else if (remainingQuotaM3 !== undefined && vol > remainingQuotaM3) {
      errors.volumeM3 = 'transportPermit.error.quota';
    }
  }
  if (checks('vehicleAndRoute') && !values.vehicleAndRoute.trim()) {
    errors.vehicleAndRoute = 'transportPermit.error.required';
  }
  if (checks('expiryDate') && !values.expiryDate) {
    errors.expiryDate = 'transportPermit.error.expiry';
  } else if (checks('expiryDate') && today && values.expiryDate < today) {
    errors.expiryDate = 'transportPermit.error.expiryPast';
  }

  return errors;
}

export function firstStepWithError(errors: FieldErrors<TransportPermitFormValues>): number {
  return STEP_FIELDS.findIndex((fields) => fields.some((field) => errors[field]));
}

export function toTransportPermitInput(values: TransportPermitFormValues): TransportPermitInput {
  const volRaw = values.volumeM3.replace(/m³|m3/gi, '').trim();
  const parsedVol = Number(volRaw);
  const parsedTrips = Number(values.scheduledTripsCount);
  return {
    permitId: values.permitId.trim(),
    scope: values.scope,
    tripOrConsignmentRef: values.tripOrConsignmentRef.trim(),
    deliveryNoteRef: values.deliveryNoteRef.trim(),
    parentFellingPermit: values.parentFellingPermit.trim(),
    vehicleAndRoute: values.vehicleAndRoute.trim(),
    driverName: values.driverName.trim() || undefined,
    volumeM3: Number.isFinite(parsedVol) && parsedVol > 0 ? parsedVol : 0,
    selectedLogIds: values.selectedLogIds.length > 0 ? values.selectedLogIds : undefined,
    scheduledTripsCount:
      values.scope === 'PER_CONSIGNMENT' && Number.isFinite(parsedTrips) && parsedTrips >= 2
        ? parsedTrips
        : values.scope === 'PER_CONSIGNMENT'
          ? 3
          : 1,
    expiryDate: values.expiryDate,
    documentName: values.documentName.trim() || undefined,
    issueImmediately: values.issueImmediately,
  };
}
