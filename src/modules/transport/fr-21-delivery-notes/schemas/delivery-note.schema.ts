import type { Trip } from '@/modules/transport/fr-20-trips';

import type { DeliveryNote, DeliveryNoteIssuer, DeliveryNoteLine } from '../types/delivery-note.types';

/**
 * Placeholder company details copied from the wireframe (S-05.3).
 * TODO: read these from company settings (FR-57 master data) once that exists.
 */
export const DEFAULT_ISSUER: DeliveryNoteIssuer = {
  name: 'Timber Co. (Pvt) Ltd.',
  address: 'No. 45, Industrial Zone, Horana',
  phone: '034 226 1100',
  email: 'info@timberco.lk',
  vatNo: 'VAT 104-332-110',
};

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

/** Build the printable note from a dispatched trip. A trip without a note number has no note yet. */
export function buildDeliveryNote(trip: Trip): DeliveryNote | undefined {
  if (!trip.deliveryNoteNo) return undefined;

  const lines: DeliveryNoteLine[] = trip.logs.map((l, i) => ({
    position: i + 1,
    logId: l.logId,
    treeId: l.treeId,
    species: l.species,
    lengthM: l.lengthM,
    volumeM3: l.volumeM3,
  }));

  return {
    noteNo: trip.deliveryNoteNo,
    tripId: trip.id,
    tripCode: trip.tripCode,
    issuedDate: trip.departedAt.slice(0, 10),
    permitRef: trip.permitRef,
    vehicleNo: trip.vehicleNo,
    driverName: trip.driverName,
    originSite: trip.originSite,
    destinationMill: trip.destinationMill,
    fellingPermits: [...new Set(trip.logs.map((l) => l.fellingPermitRef))].sort(),
    lines,
    totalLogs: lines.length,
    totalVolumeM3: round3(lines.reduce((sum, l) => sum + l.volumeM3, 0)),
  };
}

/** All notes, newest first. */
export function listDeliveryNotes(trips: Trip[]): DeliveryNote[] {
  return trips
    .map(buildDeliveryNote)
    .filter((n): n is DeliveryNote => n !== undefined)
    .sort((a, b) => (a.issuedDate === b.issuedDate ? b.noteNo.localeCompare(a.noteNo) : b.issuedDate.localeCompare(a.issuedDate)));
}

/** Text put into the "Scan to verify" QR code. The backend verification endpoint will replace it later. */
export function verificationCode(note: DeliveryNote): string {
  return [`DN:${note.noteNo}`, `TRIP:${note.tripCode}`, `PERMIT:${note.permitRef}`, `LOGS:${note.totalLogs}`].join('|');
}
