export type OrderStatus =
  | 'Draft'
  | 'Not Started'
  | 'In progress'
  | 'Completed';

export type Output = {
  id: string;
  product: string;
  grade: string;
  length: number;
  width: number;
  thickness: number;
  quantity: number;
  volume: number;
};

export type Order = {
  id: string;
  date: string;
  location: string;
  operator: string;
  logIds: string[];
  status: OrderStatus;
  outputs: Output[];
  draftStep?: number;
};