import type {
  TransportPermitFormValues,
  TransportPermitInput,
} from '../types/transport-permit.types';

export type FieldErrors<T> = Partial<Record<keyof T, string>>;
type Field = keyof TransportPermitFormValues;

export const STEP_FIELDS: Field[][] = [
  [
    'permitId',
    'parentFellingPermit',
    'tripOrConsignmentRef',
    'deliveryNoteRef',
    'scheduledTripsCount',
  ],
  ['volumeM3', 'vehicleAndRoute', 'expiryDate'],
  [],
];

export const DRAFT_FIELDS: Field[] = ['permitId', 'parentFellingPermit'];

export function validateTransportPermit(
  values: TransportPermitFormValues,
  fields: Field[] = STEP_FIELDS.flat(),
  remainingQuotaM3?: number,
): FieldErrors<TransportPermitFormValues> {
  const errors: FieldErrors<TransportPermitFormValues> = {};
  const checks = (field: Field) => fields.includes(field);

  if (checks('permitId') && !values.permitId.trim()) {
    errors.permitId = 'This field is required.';
  }
  if (checks('parentFellingPermit') && !values.parentFellingPermit.trim()) {
    errors.parentFellingPermit = 'This field is required.';
  }
  if (checks('tripOrConsignmentRef') && !values.tripOrConsignmentRef.trim()) {
    errors.tripOrConsignmentRef = 'This field is required.';
  }
  if (checks('deliveryNoteRef') && !values.deliveryNoteRef.trim()) {
    errors.deliveryNoteRef = 'Delivery Note reference is required (BR-04).';
  }
  if (checks('scheduledTripsCount') && values.scope === 'PER_CONSIGNMENT') {
    const count = Number(values.scheduledTripsCount);
    if (!values.scheduledTripsCount.trim() || !Number.isInteger(count) || count < 2) {
      errors.scheduledTripsCount = 'A batch consignment must have at least 2 scheduled trips.';
    }
  }
  if (checks('volumeM3')) {
    const volRaw = values.volumeM3.replace(/m³|m3/gi, '').trim();
    const vol = Number(volRaw);
    if (!volRaw) {
      errors.volumeM3 = 'This field is required.';
    } else if (!Number.isFinite(vol) || vol <= 0) {
      errors.volumeM3 = 'Enter a number greater than 0.';
    } else if (remainingQuotaM3 !== undefined && vol > remainingQuotaM3) {
      errors.volumeM3 = `BR-01 Quota Exceeded: ${vol.toFixed(1)} m³ exceeds remaining parent permit quota (${remainingQuotaM3.toFixed(1)} m³).`;
    }
  }
  if (checks('vehicleAndRoute') && !values.vehicleAndRoute.trim()) {
    errors.vehicleAndRoute = 'This field is required.';
  }
  if (checks('expiryDate') && !values.expiryDate) {
    errors.expiryDate = 'Expiry date is required (FR-07 / BR-06).';
  }

  return errors;
}

export function firstStepWithError(
  errors: FieldErrors<TransportPermitFormValues>,
): number {
  return STEP_FIELDS.findIndex((fields) => fields.some((field) => errors[field]));
}

export function toTransportPermitInput(
  values: TransportPermitFormValues,
): TransportPermitInput {
  const volRaw = values.volumeM3.replace(/m³|m3/gi, '').trim();
  const parsedVol = Number(volRaw);
  const parsedTrips = Number(values.scheduledTripsCount);
  return {
    permitId: values.permitId.trim(),
    scope: values.scope,
    tripOrConsignmentRef: values.tripOrConsignmentRef.trim() || 'TRP-NEW',
    deliveryNoteRef: values.deliveryNoteRef.trim() || 'DN-2026-090',
    parentFellingPermit: values.parentFellingPermit.trim(),
    vehicleAndRoute: values.vehicleAndRoute.trim() || 'TBD',
    driverName: values.driverName.trim() || undefined,
    volumeM3: Number.isFinite(parsedVol) && parsedVol > 0 ? parsedVol : 0,
    selectedLogIds: values.selectedLogIds.length > 0 ? values.selectedLogIds : undefined,
    scheduledTripsCount:
      values.scope === 'PER_CONSIGNMENT' && Number.isFinite(parsedTrips) && parsedTrips >= 2
        ? parsedTrips
        : values.scope === 'PER_CONSIGNMENT'
          ? 3
          : 1,
    expiryDate: values.expiryDate || '2026-12-15',
    documentName: values.documentName.trim() || undefined,
    issueImmediately: values.issueImmediately,
  };
}
