/** FR-40 credit activity: everything that changed a customer's credit, kept for the audit trail (BR-09). */
export type CreditEventType = 'HOLD' | 'RELEASE' | 'LIMIT' | 'REMINDER';

export interface CreditEvent {
  id: string;
  customerCode: string;
  type: CreditEventType;
  /** ISO date-time. */
  at: string;
  by: string;
  note: string;
  /** Credit limit before / after (LIMIT only). */
  from?: number;
  to?: number;
}
