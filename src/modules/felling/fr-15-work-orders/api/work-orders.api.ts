/**
 * FR-15 · Felling work orders – backend calls. Components never call fetch directly.
 * While NEXT_PUBLIC_USE_MOCK_API is on, records are kept in the shared mock store (browser storage).
 * No delete: a work order is cancelled with a reason and stays on record (BR-09).
 *
 * Backend (felling module, FR-15):
 *   GET  /felling/work-orders (paged)       GET  /felling/work-orders/form-options
 *   POST /felling/work-orders               PUT  /felling/work-orders/{id}  { ...input, version }
 *   POST /felling/work-orders/{id}/start | complete | cancel  { note }  (cancel needs APPROVE)
 *   GET  /felling/teams                     GET  /felling/coordinators
 */
import { listAllSiteLots, siteLotName } from '@/modules/site-tree/fr-10-site-lot';
import { api, ApiError, USE_MOCK_API } from '@/shared/lib/api-client';
import { addDays, companyToday } from '@/shared/lib/dates';
import { readMockUsers } from '@/shared/lib/mock/users.mock';
import { mockDelay, MockApiError, readMock, writeMock } from '@/shared/lib/mock-store';

import type { WorkOrderErrors } from '../schemas/work-orders.schema';
import type {
  FellingTeam,
  FellingWorkOrder,
  WorkOrderAction,
  WorkOrderInput,
  WorkOrderStatus,
} from '../types/work-orders.types';

const ENDPOINT = '/felling/work-orders';
const MOCK_KEY = 'felling.fr15.work-orders.v2';

/** TODO: load from master data (FR-57). */
export const FELLING_TEAMS: FellingTeam[] = [
  { id: 'TEAM-A', name: 'Felling team A', leader: 'Kasun Silva', members: 6 },
  { id: 'TEAM-B', name: 'Felling team B', leader: 'P. Wijeratne', members: 5 },
  { id: 'TEAM-C', name: 'Felling team C', leader: 'S. Gamage', members: 4 },
];

/** TODO: load from the FR-18 equipment register. */
export const EQUIPMENT = ['Chainsaw', 'Skidder', 'Log loader', 'Winch', 'Tractor and trailer'];

/** Roles that may coordinate felling work. */
const COORDINATOR_ROLES = new Set(['FORESTRY_SUPERVISOR', 'FIELD_TEAM', 'COMPLIANCE', 'ADMIN']);

/** People who can coordinate a work order: active users with a felling role. */
export async function listCoordinators(): Promise<string[]> {
  if (!USE_MOCK_API) return api.get<string[]>('/felling/coordinators');
  return readMockUsers()
    .filter((u) => u.status === 'ACTIVE' && COORDINATOR_ROLES.has(u.role) && u.role !== 'ADMIN')
    .map((u) => u.fullName);
}

/** Active felling teams. */
export async function listTeams(): Promise<FellingTeam[]> {
  if (!USE_MOCK_API) return api.get<FellingTeam[]>('/felling/teams');
  return FELLING_TEAMS;
}

/** A lot the form can pick, with its current felling permit. `ready`: the permit is ACTIVE and in date (BR-06). */
export interface WorkOrderLotOption {
  id: string;
  label: string;
  permitId: string;
  ready: boolean;
  latitude?: number;
  longitude?: number;
}

export interface WorkOrderFormOptions {
  lots: WorkOrderLotOption[];
  teams: FellingTeam[];
  coordinators: string[];
  equipment: string[];
}

/** Drop-downs of the form: open lots with their permit, active teams, coordinators and equipment. */
export async function getWorkOrderFormOptions(): Promise<WorkOrderFormOptions> {
  if (!USE_MOCK_API) return api.get<WorkOrderFormOptions>(`${ENDPOINT}/form-options`);
  const [lots, coordinators] = await Promise.all([listAllSiteLots(), listCoordinators()]);
  return {
    lots: lots.map((l) => ({
      id: l.id,
      label: siteLotName(l),
      permitId: l.permit,
      ready: Boolean(l.permit),
      latitude: l.latitude,
      longitude: l.longitude,
    })),
    teams: FELLING_TEAMS,
    coordinators,
    equipment: EQUIPMENT,
  };
}

/** What the backend sends: empty optional text is left out. */
type WorkOrderView = Omit<FellingWorkOrder, 'notes' | 'teamLeader' | 'coordinator' | 'createdBy'> & {
  notes?: string;
  teamLeader?: string;
  coordinator?: string;
  createdBy?: string;
};

function fromView(v: WorkOrderView): FellingWorkOrder {
  return {
    ...v,
    notes: v.notes ?? '',
    teamLeader: v.teamLeader ?? '',
    coordinator: v.coordinator ?? '',
    createdBy: v.createdBy ?? '',
    equipment: v.equipment ?? [],
    history: v.history ?? [],
  };
}

const FIELD_CODES: Record<string, { field: keyof WorkOrderErrors; key: string }> = {
  UNKNOWN_LOT: { field: 'siteLotId', key: 'workOrders.error.unknownLot' },
  LOT_CLOSED: { field: 'siteLotId', key: 'workOrders.error.lotClosed' },
  NO_PERMIT: { field: 'siteLotId', key: 'workOrders.error.noPermit' },
  PERMIT_NOT_VALID: { field: 'siteLotId', key: 'workOrders.error.permitNotValid' },
  LOT_LOCKED: { field: 'siteLotId', key: 'workOrders.error.lotLocked' },
  UNKNOWN_TEAM: { field: 'teamId', key: 'workOrders.error.unknownTeam' },
  UNKNOWN_COORDINATOR: { field: 'coordinator', key: 'workOrders.error.unknownCoordinator' },
};

const MESSAGE_CODES: Record<string, string> = {
  CLOSED: 'workOrders.error.closed',
  BAD_STATUS: 'workOrders.error.badStatus',
  NOT_FOUND: 'workOrders.error.notFound',
  VERSION_CONFLICT: 'workOrders.error.versionConflict',
  PERMIT_NOT_VALID: 'workOrders.error.permitNotValid',
  NO_PERMIT: 'workOrders.error.noPermit',
  LOT_CLOSED: 'workOrders.error.lotClosed',
  REASON_REQUIRED: 'workOrders.error.reason',
};

const FORM_FIELDS = ['scheduledDate', 'siteLotId', 'teamId', 'coordinator', 'equipment', 'targetTrees', 'notes'];
const isFormField = (name: unknown): name is keyof WorkOrderErrors =>
  typeof name === 'string' && FORM_FIELDS.includes(name);

function errorCode(error: unknown): string | undefined {
  if (error instanceof ApiError) return error.code;
  if (error instanceof MockApiError) return error.code;
  return undefined;
}

/** A failed save as field errors and/or a form message (i18n keys); unknown failures give `common.saveError`. */
export function workOrderSaveError(error: unknown): { fields: WorkOrderErrors; message: string | null } {
  const code = errorCode(error);
  if (!code) return { fields: {}, message: 'common.saveError' };
  const mapped = FIELD_CODES[code];
  if (mapped) return { fields: { [mapped.field]: mapped.key }, message: null };
  if (MESSAGE_CODES[code]) return { fields: {}, message: MESSAGE_CODES[code] };
  if (error instanceof ApiError) {
    const details = (error.body as { details?: { field?: unknown } } | undefined)?.details;
    const fields: WorkOrderErrors = {};
    if (isFormField(details?.field)) fields[details.field] = 'workOrders.error.invalid';
    for (const f of error.fieldErrors) if (isFormField(f.field)) fields[f.field] = 'workOrders.error.invalid';
    if (Object.keys(fields).length > 0) return { fields, message: null };
  }
  return { fields: {}, message: 'common.saveError' };
}

/** The message (i18n key) for a failed start / complete / cancel. */
export function workOrderActionError(error: unknown): string {
  const code = errorCode(error);
  return (code && MESSAGE_CODES[code]) || 'common.saveError';
}

function seed(): FellingWorkOrder[] {
  const today = companyToday();
  const year = today.slice(0, 4);
  const at = (date: string, time = '08:30') => `${date}T${time}:00+05:30`;
  const order = (
    n: number,
    scheduledDate: string,
    site: { id: string; name: string; permit: string; lat: number; lng: number },
    teamId: string,
    status: WorkOrderStatus,
    targetTrees: number,
    equipment: string[],
    extra: Partial<FellingWorkOrder> = {},
  ): FellingWorkOrder => {
    const team = FELLING_TEAMS.find((x) => x.id === teamId) ?? FELLING_TEAMS[0];
    const created = addDays(scheduledDate, -5);
    const history: FellingWorkOrder['history'] = [{ action: 'CREATED', by: 'Asela Silva', at: at(created, '10:15') }];
    if (status !== 'PLANNED' && status !== 'CANCELLED') {
      history.push({ action: 'STARTED', by: 'Kasun Silva', at: at(scheduledDate, '07:10') });
    }
    if (status === 'COMPLETED') {
      history.push({ action: 'COMPLETED', by: 'Asela Silva', at: at(addDays(scheduledDate, 2), '16:40') });
    }
    return {
      id: String(n),
      workOrderId: `WO-${year}-${String(n).padStart(3, '0')}`,
      scheduledDate,
      siteLotId: site.id,
      siteLot: site.name,
      permitId: site.permit,
      latitude: site.lat,
      longitude: site.lng,
      teamId: team.id,
      teamName: team.name,
      teamLeader: team.leader,
      coordinator: 'Asela Silva',
      equipment,
      targetTrees,
      notes: '',
      status,
      createdBy: 'Asela Silva',
      createdAt: at(created, '10:15'),
      history,
      ...extra,
    };
  };
  const ratnapura1 = {
    id: '1',
    name: 'Ratnapura South Lot A / Lot 1',
    permit: 'FP-2026-001',
    lat: 6.6828,
    lng: 80.3992,
  };
  const ratnapura2 = {
    id: '2',
    name: 'Ratnapura South Lot A / Lot 2',
    permit: 'FP-2026-001',
    lat: 6.6871,
    lng: 80.4057,
  };
  const kalutara = {
    id: '3',
    name: 'Kalutara Ridge Block 2 / Lot 1',
    permit: 'FP-2026-002',
    lat: 6.7156,
    lng: 80.0624,
  };
  const kegalle4 = { id: '4', name: 'Kegalle Block B / Lot 4', permit: 'FP-2026-003', lat: 7.0447, lng: 80.2551 };
  const kegalle6 = { id: '5', name: 'Kegalle Block B / Lot 6', permit: 'FP-2026-003', lat: 7.0461, lng: 80.2603 };
  const galle = { id: '7', name: 'Galle Forest Fringe / Lot 2', permit: 'FP-2026-005', lat: 6.3012, lng: 80.3234 };
  const saws = ['Chainsaw', 'Winch'];
  const full = ['Chainsaw', 'Skidder', 'Log loader'];
  return [
    order(16, addDays(today, 6), ratnapura2, 'TEAM-C', 'PLANNED', 6, saws),
    order(15, addDays(today, 2), ratnapura1, 'TEAM-B', 'PLANNED', 10, full, {
      notes: 'Dry-season road only: confirm the access road the day before.',
    }),
    order(14, addDays(today, -3), kegalle4, 'TEAM-A', 'IN_PROGRESS', 12, full),
    order(13, addDays(today, -12), kalutara, 'TEAM-A', 'COMPLETED', 8, ['Chainsaw', 'Tractor and trailer'], {
      coordinator: 'Kasun Silva',
    }),
    order(12, addDays(today, -20), galle, 'TEAM-B', 'COMPLETED', 5, saws),
    order(11, addDays(today, -25), kegalle6, 'TEAM-C', 'CANCELLED', 6, saws, {
      history: [
        { action: 'CREATED', by: 'Asela Silva', at: at(addDays(today, -30), '10:15') },
        {
          action: 'CANCELLED',
          by: 'Asela Silva',
          at: at(addDays(today, -26), '15:05'),
          note: 'Access road flooded after heavy rain.',
        },
      ],
    }),
  ];
}

const read = () => readMock(MOCK_KEY, seed);
const write = (items: FellingWorkOrder[]) => writeMock(MOCK_KEY, items);

export async function listWorkOrders(): Promise<FellingWorkOrder[]> {
  if (!USE_MOCK_API) return (await api.list<WorkOrderView>(ENDPOINT)).map(fromView);
  await mockDelay();
  return read().sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate));
}

/** Site, permit, location and team details the order copies, looked up from their sources. */
async function resolve(input: WorkOrderInput) {
  const sites = await listAllSiteLots();
  const site = sites.find((s) => s.id === input.siteLotId);
  const team = FELLING_TEAMS.find((x) => x.id === input.teamId);
  if (!site || !team) throw new MockApiError('NOT_FOUND', 400);
  return {
    siteLot: siteLotName(site),
    permitId: site.permit,
    latitude: site.latitude,
    longitude: site.longitude,
    teamName: team.name,
    teamLeader: team.leader,
  };
}

export async function createWorkOrder(input: WorkOrderInput, by: string): Promise<FellingWorkOrder> {
  if (!USE_MOCK_API) return fromView(await api.post<WorkOrderView>(ENDPOINT, input));
  await mockDelay();
  const all = read();
  const n = all.reduce((max, o) => Math.max(max, Number(o.id) || 0), 0) + 1;
  const now = new Date().toISOString();
  const created: FellingWorkOrder = {
    ...input,
    ...(await resolve(input)),
    id: String(n),
    workOrderId: `WO-${companyToday().slice(0, 4)}-${String(n).padStart(3, '0')}`,
    status: 'PLANNED',
    createdBy: by,
    createdAt: now,
    history: [{ action: 'CREATED', by, at: now }],
  };
  write([created, ...all]);
  return created;
}

export async function updateWorkOrder(
  id: string,
  input: WorkOrderInput,
  by: string,
  version?: number,
): Promise<FellingWorkOrder> {
  if (!USE_MOCK_API) return fromView(await api.put<WorkOrderView>(`${ENDPOINT}/${id}`, { ...input, version }));
  await mockDelay();
  const all = read();
  const current = all.find((o) => o.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  if (current.status === 'COMPLETED' || current.status === 'CANCELLED') {
    throw new MockApiError('CLOSED', 409);
  }
  const updated: FellingWorkOrder = {
    ...current,
    ...input,
    ...(await resolve(input)),
    history: [...current.history, { action: 'UPDATED', by, at: new Date().toISOString() }],
  };
  write(all.map((o) => (o.id === id ? updated : o)));
  return updated;
}

const NEXT: Record<WorkOrderStatus, WorkOrderStatus[]> = {
  PLANNED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};
const ACTION: Record<WorkOrderStatus, WorkOrderAction> = {
  PLANNED: 'UPDATED',
  IN_PROGRESS: 'STARTED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

/** Start, complete or cancel (cancel needs a reason, kept in the history). */
export async function changeWorkOrderStatus(
  id: string,
  status: WorkOrderStatus,
  by: string,
  note = '',
): Promise<FellingWorkOrder> {
  if (!USE_MOCK_API) {
    const path: Partial<Record<WorkOrderStatus, string>> = {
      IN_PROGRESS: 'start',
      COMPLETED: 'complete',
      CANCELLED: 'cancel',
    };
    if (!path[status]) throw new MockApiError('BAD_STATUS', 409);
    return fromView(await api.post<WorkOrderView>(`${ENDPOINT}/${id}/${path[status]}`, { note }));
  }
  await mockDelay();
  const all = read();
  const current = all.find((o) => o.id === id);
  if (!current) throw new MockApiError('NOT_FOUND', 404);
  if (!NEXT[current.status].includes(status)) {
    throw new MockApiError('BAD_STATUS', 409);
  }
  const updated: FellingWorkOrder = {
    ...current,
    status,
    history: [
      ...current.history,
      { action: ACTION[status], by, at: new Date().toISOString(), ...(note ? { note } : {}) },
    ],
  };
  write(all.map((o) => (o.id === id ? updated : o)));
  return updated;
}

export const canMoveTo = (from: WorkOrderStatus, to: WorkOrderStatus) => NEXT[from].includes(to);

/** A team as the teams popup manages it (the backend's TeamView). */
export interface ManagedTeam extends FellingTeam {
  active: boolean;
  version: number;
}

export interface TeamForm {
  code: string;
  name: string;
  leader: string;
  members: number;
}

/** All teams, inactive ones included. Adding and changing teams needs the backend (there is no mock register). */
export function listAllTeams(): Promise<ManagedTeam[]> {
  return api.get<ManagedTeam[]>('/felling/teams', { query: { includeInactive: true } });
}

export function createTeam(team: TeamForm): Promise<ManagedTeam> {
  return api.post<ManagedTeam>('/felling/teams', team);
}

export function setTeamActive(team: ManagedTeam, active: boolean): Promise<ManagedTeam> {
  const { id, name, leader, members, version } = team;
  return api.put<ManagedTeam>(`/felling/teams/${encodeURIComponent(id)}`, {
    code: id,
    name,
    leader,
    members,
    active,
    version,
  });
}
