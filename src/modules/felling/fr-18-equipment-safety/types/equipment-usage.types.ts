/**
 * Equipment usage records (FR-18).
 * Field names are a proposal until the backend publishes its DTO in docs/api/. Keep them in sync then.
 */
import { RECORD_STATUSES, type RecordStatus, type WorkflowRecord } from './workflow.types';

export type { WorkOrderOption } from './workflow.types';

export const EQUIPMENT_TYPES = [
  'CHAINSAW',
  'SKIDDER',
  'TRACTOR',
  'LOADER',
  'CRANE',
  'WINCH',
  'TRUCK',
  'OTHER',
] as const;
export type EquipmentType = (typeof EQUIPMENT_TYPES)[number];

/** State of the machine at the end of the shift. */
export const EQUIPMENT_CONDITIONS = ['GOOD', 'NEEDS_SERVICE', 'BREAKDOWN'] as const;
export type EquipmentCondition = (typeof EQUIPMENT_CONDITIONS)[number];

/** Record lifecycle: the shared approval workflow (types/workflow.types.ts). */
export const EQUIPMENT_USAGE_STATUSES = RECORD_STATUSES;
export type EquipmentUsageStatus = RecordStatus;

export interface EquipmentUsage extends WorkflowRecord {
  /** ISO date, YYYY-MM-DD. */
  usageDate: string;
  /** Felling work order (FR-15), e.g. 'WO-2026-041'. */
  workOrderRef: string;
  siteRef: string;
  siteName: string;
  equipmentType: EquipmentType;
  /** Asset number or plate of the machine, e.g. 'CS-014'. */
  equipmentCode: string;
  operatorName: string;
  /** 24h time, HH:mm. */
  startTime: string;
  endTime: string;
  /** Calculated from start and end time. */
  hoursUsed: number;
  /** Litres; null when not recorded. */
  fuelLitres: number | null;
  condition: EquipmentCondition;
  notes: string;
}

/** What the form sends to create or update a record. */
export interface EquipmentUsageInput {
  usageDate: string;
  workOrderRef: string;
  equipmentType: EquipmentType;
  equipmentCode: string;
  operatorName: string;
  startTime: string;
  endTime: string;
  fuelLitres: number | null;
  condition: EquipmentCondition;
  notes: string;
}

export interface EquipmentUsageFilters {
  search: string;
  status: EquipmentUsageStatus | '';
  equipmentType: EquipmentType | '';
  siteRef: string;
  condition: EquipmentCondition | '';
  dateFrom: string;
  dateTo: string;
}

export const EMPTY_EQUIPMENT_FILTERS: EquipmentUsageFilters = {
  search: '',
  status: '',
  equipmentType: '',
  siteRef: '',
  condition: '',
  dateFrom: '',
  dateTo: '',
};
