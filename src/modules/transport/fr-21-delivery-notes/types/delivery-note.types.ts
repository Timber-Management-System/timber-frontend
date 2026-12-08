export interface DeliveryNoteLine {
  /** 1-based row number printed on the note */
  position: number;
  logId: string;
  treeId: string;
  species: string;
  lengthM: number;
  volumeM3: number;
}

/**
 * A delivery note is the document created when a trip is dispatched (FR-20).
 * Everything on it comes from that trip, so it is built from the trip, not typed in.
 */
export interface DeliveryNote {
  /** e.g. DN-0317 */
  noteNo: string;
  tripId: string;
  tripCode: string;
  /** YYYY-MM-DD */
  issuedDate: string;
  /** Transport permit reference (BR-04: no transport without it) */
  permitRef: string;
  vehicleNo: string;
  driverName: string;
  originSite: string;
  destinationMill: string;
  /** Felling permits the logs were cut under (unique, sorted) */
  fellingPermits: string[];
  lines: DeliveryNoteLine[];
  totalLogs: number;
  totalVolumeM3: number;
}

/** Company details printed at the top of the note. */
export interface DeliveryNoteIssuer {
  name: string;
  address: string;
  phone: string;
  email: string;
  vatNo: string;
}
