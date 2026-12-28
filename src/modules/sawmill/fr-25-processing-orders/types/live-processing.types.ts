/** Phase 1 backend contract. Kept separate from the demonstration Order/Output shapes. */
export interface ProcessingOrderDto {
  id: number;
  orderNo: string;
  plannedDate?: string | null;
  locationId?: number | null;
  operatorId?: number | null;
  status: string;
  draftStep?: number | null;
  cancelReason?: string | null;
  version: number;
}

export interface ProcessingInputDto {
  id: number;
  orderId: number;
  logId: number;
  volumeM3: number;
  issuedAt?: string | null;
  voided: boolean;
  allocated: boolean;
  version: number;
}

export interface PlannedOutputDto {
  id: number;
  orderId: number;
  product: string;
  grade?: string | null;
  lengthM?: number | null;
  widthMm?: number | null;
  thicknessMm?: number | null;
  quantity?: number | null;
  volumeM3: number;
  voided: boolean;
  version: number;
}

export interface AvailableLogDto {
  logId: number;
  logNo: string;
  speciesId?: number | null;
  stockItemId: number;
  stockLocationId: number;
  volumeM3: number;
}

/** FR-17 log-tags page response (plus the older raw log representation). */
export interface TimberLogWireDto {
  id: number | string;
  logId?: string | null;
  logNo?: string | null;
  speciesId?: number | null;
  volumeM3?: number | null;
  status: string;
  stage?: string | null;
}

/** Normalized FR-25 reference. IDs used in writes are always numeric. */
export interface TimberLogDto {
  id: number;
  logNo: string;
  speciesId?: number | null;
  volumeM3?: number | null;
  status: string;
}

export interface MillDto {
  id: number;
  code: string;
  name: string;
  type: string;
  active: boolean;
}

export interface OperatorDto {
  id: number;
  fullName: string;
  status?: string;
  role?: string;
}

export interface SessionDto extends OperatorDto {
  permissions: string[];
}

export interface DraftHeader {
  plannedDate?: string;
  locationId?: number;
  operatorId?: number;
  draftStep: number;
}

export interface DraftFields {
  date: string;
  location: string;
  operator: string;
}

export interface PlanFields {
  product: string;
  grade: string;
  lengthMm: string;
  widthMm: string;
  thicknessMm: string;
  quantity: string;
  bulkVolumeM3: string;
}

export interface PlanRequest {
  product: string;
  grade: string;
  lengthM?: number;
  widthMm?: number;
  thicknessMm?: number;
  quantity?: number;
  volumeM3?: number;
}

export interface LiveOrder {
  header: ProcessingOrderDto;
  inputs: ProcessingInputDto[];
  plans: PlannedOutputDto[];
}

export interface OrderSummary {
  header: ProcessingOrderDto;
  inputCount: number;
  inputVolumeM3: number;
}

export interface ReferenceData {
  mills: MillDto[];
  operators: OperatorDto[];
  receivedLogs: TimberLogDto[];
  warnings: string[];
}
