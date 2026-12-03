export type WorkOrderStatus =
  | 'Planned'
  | 'In Progress'
  | 'Completed';

export interface FellingWorkOrder {
  id: string;
  workOrderId: string;
  scheduledDate: string;
  site: string;
  assignedTeam: string;
  equipment: string[];
  supervisor: string;
  status: WorkOrderStatus;
}

export type FellingWorkOrderCreateInput = Omit<
  FellingWorkOrder,
  'id' | 'workOrderId'
>;