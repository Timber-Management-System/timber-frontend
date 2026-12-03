import type { Reservation } from '../types';

export type ReleaseErrorKey = 'chooseReservation' | 'qtyPositive' | 'exceedsReserved';

/** Release some or all of one reservation. */
export function validateRelease(qtyM3: number, reservation: Reservation | undefined): ReleaseErrorKey | null {
  if (!reservation) return 'chooseReservation';
  if (!(qtyM3 > 0)) return 'qtyPositive';
  if (qtyM3 > reservation.qtyM3) return 'exceedsReserved';
  return null;
}
