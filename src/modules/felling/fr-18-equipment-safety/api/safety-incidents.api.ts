/**
 * Backend calls for FR-18 safety incidents. Components never call fetch directly; they use these functions.
 * USE_MOCK is in ./config.ts; the backend shapes and their mapping are in ./backend-mappers.ts.
 * Incidents are never deleted or voided; they move through their status steps and are closed.
 */
import { api } from '@/shared/lib/api-client';

import { allowedIncidentTransitions } from '../permissions/fr18-permissions';
import type { Fr18User } from '../types/user.types';
import type { IncidentStatus, SafetyIncident, SafetyIncidentInput } from '../types/safety-incident.types';

import {
  type BackendSafetyIncident,
  INCIDENT_STATUS_ACTION,
  safetyIncidentBody,
  toSafetyIncident,
} from './backend-mappers';
import { mockDelay as delay, nextMockReference, USE_MOCK } from './config';
import { createMockStore } from './mock-workflow';
import { rememberVersion, versionOf } from './versions';
import { mockWorkOrder, workOrderIdOf } from './work-orders.api';

const ENDPOINT = '/felling/safety-incidents';

/** Maps a backend answer and remembers its version for the next change. */
const received = (incident: BackendSafetyIncident) => toSafetyIncident(rememberVersion(ENDPOINT, incident));

/** An incident may be reported without a work order; one that is picked must be open. */
const workOrderIdFor = (reference: string) => (reference ? workOrderIdOf(reference) : Promise.resolve(null));

// ---------------------------------------------------------------------------------------------
// Mock data (in memory, resets on page reload)
// ---------------------------------------------------------------------------------------------

function withSite(incident: SafetyIncident): SafetyIncident {
  const wo = mockWorkOrder(incident.workOrderRef);
  return { ...incident, workOrderRef: wo.reference, siteRef: wo.siteRef, siteName: wo.siteName };
}

function mockIncident(
  n: number,
  incidentDate: string,
  incidentTime: string,
  workOrderRef: string,
  partial: Omit<
    SafetyIncident,
    | 'id'
    | 'reference'
    | 'incidentDate'
    | 'incidentTime'
    | 'workOrderRef'
    | 'siteRef'
    | 'siteName'
    | 'createdAt'
    | 'updatedAt'
  >,
): SafetyIncident {
  const at = `${incidentDate}T${incidentTime}:00`;
  return withSite({
    id: String(n),
    reference: `INC-${String(n).padStart(4, '0')}`,
    incidentDate,
    incidentTime,
    workOrderRef,
    siteRef: '',
    siteName: '',
    createdAt: at,
    updatedAt: at,
    ...partial,
  });
}

const mockStore = createMockStore<SafetyIncident>([
  mockIncident(1, '2026-11-12', '10:20', 'WO-2026-038', {
    location: 'Compartment B, felling face',
    incidentType: 'NEAR_MISS',
    severity: 'MEDIUM',
    peopleInvolved: 'Sunil Bandara',
    injuredCount: 0,
    equipmentInvolved: 'CS-014',
    description: 'Tree fell outside the planned direction after the hinge split; landed 3 m from the helper.',
    immediateAction: 'Work stopped, exclusion zone widened to two tree lengths.',
    status: 'CLOSED',
    correctiveAction: 'Refresher on directional felling and hinge size for all fellers.',
    resolution: 'Training held on 15 Nov; attendance sheet filed.',
    reportedBy: 'Nimal Perera',
    history: [
      { status: 'REPORTED', by: 'Nimal Perera', at: '2026-11-12T10:45:00', note: 'Reported from site.' },
      { status: 'UNDER_INVESTIGATION', by: 'Nimal Perera', at: '2026-11-12T14:00:00', note: 'Spoke to crew.' },
      {
        status: 'ACTION_REQUIRED',
        by: 'Nimal Perera',
        at: '2026-11-13T09:00:00',
        note: 'Refresher on directional felling and hinge size for all fellers.',
      },
      { status: 'RESOLVED', by: 'Nimal Perera', at: '2026-11-15T16:00:00', note: 'Training held on 15 Nov.' },
      { status: 'CLOSED', by: 'Nimal Perera', at: '2026-11-16T08:30:00', note: 'Signed off.' },
    ],
  }),
  mockIncident(2, '2026-11-20', '13:05', 'WO-2026-041', {
    location: 'Landing 1',
    incidentType: 'INJURY',
    severity: 'HIGH',
    peopleInvolved: 'Lahiru Wijesinghe',
    injuredCount: 1,
    equipmentInvolved: '',
    description: 'Helper cut his left forearm on a branch stub while clearing; deep cut, bleeding controlled.',
    immediateAction: 'First aid on site, taken to Hiniduma hospital; 4 stitches.',
    status: 'ACTION_REQUIRED',
    correctiveAction: 'Issue cut-resistant sleeves to helpers; check first-aid kit at every landing.',
    reportedBy: 'Nimal Perera',
    history: [
      { status: 'REPORTED', by: 'Nimal Perera', at: '2026-11-20T13:30:00', note: 'Reported from site.' },
      { status: 'UNDER_INVESTIGATION', by: 'Nimal Perera', at: '2026-11-20T17:00:00', note: 'Statements taken.' },
      {
        status: 'ACTION_REQUIRED',
        by: 'Nimal Perera',
        at: '2026-11-21T08:00:00',
        note: 'Issue cut-resistant sleeves to helpers; check first-aid kit at every landing.',
      },
    ],
  }),
  mockIncident(3, '2026-11-22', '11:40', 'WO-2026-041', {
    location: 'Landing 2',
    incidentType: 'EQUIPMENT_DAMAGE',
    severity: 'MEDIUM',
    peopleInvolved: 'Pradeep Jayasinghe',
    injuredCount: 0,
    equipmentInvolved: 'LD-01',
    description: 'Loader starter motor failed while lifting; load lowered safely.',
    immediateAction: 'Loader tagged out of service; mechanic called.',
    status: 'UNDER_INVESTIGATION',
    reportedBy: 'Nimal Perera',
    history: [
      { status: 'REPORTED', by: 'Nimal Perera', at: '2026-11-22T12:00:00', note: 'Reported from site.' },
      {
        status: 'UNDER_INVESTIGATION',
        by: 'Nimal Perera',
        at: '2026-11-22T15:00:00',
        note: 'Waiting for the mechanic report.',
      },
    ],
  }),
  mockIncident(4, '2026-11-26', '07:15', 'WO-2026-047', {
    location: 'Access road, km 2',
    incidentType: 'ENVIRONMENTAL',
    severity: 'LOW',
    peopleInvolved: 'Asanka Fernando',
    injuredCount: 0,
    equipmentInvolved: 'WP LH-4521',
    description: 'About 2 L of hydraulic oil leaked onto the road from a loose fitting.',
    immediateAction: 'Spill contained with absorbent pads; fitting tightened.',
    status: 'REPORTED',
    reportedBy: 'Nimal Perera',
    history: [{ status: 'REPORTED', by: 'Nimal Perera', at: '2026-11-26T07:40:00', note: 'Reported from site.' }],
  }),
]);

// ---------------------------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------------------------

export async function listSafetyIncidents(): Promise<SafetyIncident[]> {
  if (USE_MOCK) {
    await delay();
    return mockStore.all();
  }
  const rows = await api.list<BackendSafetyIncident>(ENDPOINT, { sort: 'occurredAt,desc' });
  return rows.map(received);
}

/** New incidents start as REPORTED. */
export async function reportSafetyIncident(input: SafetyIncidentInput, user: Fr18User): Promise<SafetyIncident> {
  if (USE_MOCK) {
    await delay();
    const now = new Date().toISOString();
    const { id, reference } = nextMockReference(mockStore.all(), 'INC');
    return mockStore.add(
      withSite({
        ...input,
        id,
        reference,
        siteRef: '',
        siteName: '',
        status: 'REPORTED',
        reportedBy: user.name,
        createdAt: now,
        updatedAt: now,
        history: [{ status: 'REPORTED', by: user.name, at: now, note: '' }],
      }),
    );
  }
  const workOrderId = await workOrderIdFor(input.workOrderRef);
  return received(await api.post<BackendSafetyIncident>(ENDPOINT, safetyIncidentBody(input, workOrderId)));
}

/** Corrects the reported details; the status is kept. */
export async function updateSafetyIncident(id: string, input: SafetyIncidentInput): Promise<SafetyIncident> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, (i) => {
      if (i.status !== 'REPORTED' && i.status !== 'UNDER_INVESTIGATION') {
        throw new Error(`${i.reference} can no longer be edited`);
      }
      return withSite({ ...i, ...input });
    });
  }
  const [workOrderId, version] = await Promise.all([workOrderIdFor(input.workOrderRef), versionOf(ENDPOINT, id)]);
  const body = safetyIncidentBody(input, workOrderId, version);
  return received(await api.put<BackendSafetyIncident>(`${ENDPOINT}/${id}`, body));
}

/** Moves the incident to its next status, recording who, when and why. */
export async function changeSafetyIncidentStatus(
  id: string,
  nextStatus: IncidentStatus,
  note: string,
  user: Fr18User,
): Promise<SafetyIncident> {
  if (USE_MOCK) {
    await delay();
    return mockStore.update(id, (i) => {
      if (!allowedIncidentTransitions(user, i).includes(nextStatus)) {
        throw new Error(`${i.reference} cannot move from ${i.status} to ${nextStatus}`);
      }
      return {
        ...i,
        status: nextStatus,
        correctiveAction: nextStatus === 'ACTION_REQUIRED' ? note : i.correctiveAction,
        resolution: nextStatus === 'RESOLVED' ? note : i.resolution,
        history: [...i.history, { status: nextStatus, by: user.name, at: new Date().toISOString(), note }],
      };
    });
  }
  if (nextStatus === 'REPORTED') throw new Error('An incident cannot go back to REPORTED');
  const version = await versionOf(ENDPOINT, id);
  const path = `${ENDPOINT}/${id}/${INCIDENT_STATUS_ACTION[nextStatus]}`;
  return received(await api.post<BackendSafetyIncident>(path, { version, reason: note }));
}
