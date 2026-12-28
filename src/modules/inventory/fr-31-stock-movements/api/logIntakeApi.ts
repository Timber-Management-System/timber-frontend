import { api, USE_MOCK_API } from '@/shared/lib/api-client';

/** How many logs of a confirmed receipt are in yard stock. */
export interface LogIntake {
  receiptId: number;
  receiptNo: string;
  logs: number;
  inStock: number;
}

const PATH = '/inventory/log-intake';

// Only live (backend) receipts can be added to stock; sample data has none.
const NONE: LogIntake = { receiptId: 0, receiptNo: '', logs: 0, inStock: 0 };

export async function fetchLogIntake(receiptId: number): Promise<LogIntake> {
  if (USE_MOCK_API) return NONE;
  return api.get<LogIntake>(`${PATH}/${receiptId}`);
}

/** Adds the receipt's logs to yard stock. Safe to repeat: logs already in stock are left alone. */
export async function addReceiptToStock(receiptId: number): Promise<LogIntake> {
  if (USE_MOCK_API) return NONE;
  return api.post<LogIntake>(`${PATH}/${receiptId}`);
}
