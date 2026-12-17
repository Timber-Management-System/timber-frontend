/**
 * FR-15 · Felling work orders: which team fells which lot, when, with what equipment, and who
 * coordinates it. Field names are the frontend's proposal until the backend publishes its DTO.
 */
export type WorkOrderStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

/** A felling crew. TODO: load from master data (FR-57) when it exists. */
export interface FellingTeam {
  id: string;
  name: string;
  /** Crew leader in the field. */
  leader: string;
  members: number;
}

export type WorkOrderAction = 'CREATED' | 'UPDATED' | 'STARTED' | 'COMPLETED' | 'CANCELLED';

export interface WorkOrderEvent {
  action: WorkOrderAction;
  by: string;
  /** ISO date-time. */
  at: string;
  note?: string;
}

export interface FellingWorkOrder {
  id: string;
  /** Shown to users, e.g. "WO-2026-015". Given by the system. */
  workOrderId: string;
  /** "YYYY-MM-DD". */
  scheduledDate: string;
  /** FR-10 site / lot. */
  siteLotId: string;
  siteLot: string;
  /** The lot's felling permit (FR-05), copied when the order is saved. */
  permitId: string;
  latitude?: number;
  longitude?: number;
  teamId: string;
  teamName: string;
  teamLeader: string;
  /** The supervisor who plans the work and answers for it. */
  coordinator: string;
  equipment: string[];
  /** Trees the team should fell. */
  targetTrees: number;
  notes: string;
  status: WorkOrderStatus;
  /** Who added the work order. */
  createdBy: string;
  /** ISO date-time. */
  createdAt: string;
  history: WorkOrderEvent[];
  /** Trees put on the order and not released (backend). */
  assignedTrees?: number;
  /** Why it was cancelled (CANCELLED only). */
  cancelReason?: string;
  /** Optimistic-lock version from the backend; sent back on update. */
  version?: number;
}

/** What the form sends; the rest is filled in by the system. */
export interface WorkOrderInput {
  scheduledDate: string;
  siteLotId: string;
  teamId: string;
  coordinator: string;
  equipment: string[];
  targetTrees: number;
  notes: string;
}

/** Form values are text while typing. */
export interface WorkOrderFormValues {
  scheduledDate: string;
  siteLotId: string;
  teamId: string;
  coordinator: string;
  equipment: string[];
  targetTrees: string;
  notes: string;
}
