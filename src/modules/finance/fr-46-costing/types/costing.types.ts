/** Cost of one processing order. */
export interface BatchCost {
  id: string;
  orderNo: string;
  status: string;
  inputM3: number;
  outputM3: number;
  logs: number;
  labour: number;
  transport: number;
  machine: number;
  /** Overhead and any other category. */
  other: number;
  total: number;
  /** Missing while nothing has been produced. */
  costPerM3: number | null;
}
