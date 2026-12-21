import { fetchTripsData } from '@/modules/transport/fr-20-trips';
import { api, USE_MOCK_API } from '@/shared/lib/api-client';
import { MockApiError, mockDelay } from '@/shared/lib/mock-store';

import { listDeliveryNotes } from '../schemas/delivery-note.schema';
import type { DeliveryNote } from '../types/delivery-note.types';

/** Backend (FR-21): GET /transport/delivery-notes (a page) and GET /transport/delivery-notes/{noteNo}. */
const ENDPOINT = '/transport/delivery-notes';

/** In mock mode the notes are built from the FR-20 trips. The real backend returns them directly. */
export async function fetchDeliveryNotes(): Promise<DeliveryNote[]> {
  if (!USE_MOCK_API) {
    return api.list<DeliveryNote>(ENDPOINT);
  }
  await mockDelay(150);
  const { trips } = await fetchTripsData();
  return listDeliveryNotes(trips);
}

export async function fetchDeliveryNote(noteNo: string): Promise<DeliveryNote> {
  if (!USE_MOCK_API) {
    return api.get<DeliveryNote>(`${ENDPOINT}/${encodeURIComponent(noteNo)}`);
  }
  await mockDelay(120);
  const { trips } = await fetchTripsData();
  const note = listDeliveryNotes(trips).find((n) => n.noteNo === noteNo);
  if (!note) throw new MockApiError('NOT_FOUND', 404);
  return note;
}
