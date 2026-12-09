import type { Crew, WageStatus } from '../utils/wages';

export interface Worker {
  id: string;
  name: string;
  crew: Crew;
  site: string;
  /** Agreed rates (master data); copied into each record so later rate changes don't alter history. */
  dailyRate: number;
  otRate: number;
}

export interface WageAdjustment {
  at: string;
  by: string;
  reason: string;
  changes: { field: string; from: number; to: number }[];
}

export interface WageInput {
  workerId: string;
  /** Any date in the week; stored as the Monday. */
  weekStart: string;
  daysWorked: number;
  dailyRate: number;
  otHours: number;
  otRate: number;
  allowances: number;
  deductions: number;
}

export interface WageRecord extends WageInput {
  id: string;
  status: WageStatus;
  enteredBy: string;
  enteredAt: string;
  approvedBy?: string;
  adjustments: WageAdjustment[];
}

export interface WageData {
  workers: Worker[];
  records: WageRecord[];
  /** m³ produced / handled per crew, per week (Monday date → crew → m³), for labour cost per m³. */
  output: Record<string, Partial<Record<Crew, number>>>;
}
