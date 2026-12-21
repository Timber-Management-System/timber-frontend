// Live FR-25 uses the shared API mode; the original demonstration screens remain intact.
export { Dashboard, CreateOrder, RecordOutput } from './components/ProcessingEntry';
// Legacy mock-only helpers are still consumed by FR-26/FR-27. Their integrations are separate.
export { getOrders, logs, volume } from './api/processingApi';
export type { Order, OrderStatus } from './types/processing.types';
