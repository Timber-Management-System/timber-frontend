/**
 * FR-38 data access: GET and PUT /sales/dispatches/desk. Quantities are m³, as on the sales order.
 * Saving moves the delivery to the given status; sending takes the timber out of the order's reserved stock.
 */
import { api } from '@/shared/lib/api-client';

const DESK = '/sales/dispatches/desk';

type ItemDto = {
  lineId: number;
  species: string | null;
  grade: string | null;
  size: string | null;
  orderM3: number;
  reservedM3: number;
  dispatchM3: number;
  unitPrice: number | null;
  discountPct: number | null;
};

type OrderDto = {
  orderId: number;
  orderNo: string;
  customerName: string | null;
  address: string | null;
  mobile: string | null;
  deliveryDate: string | null;
  status: 'PLANNED' | 'DISPATCHED' | 'DELIVERED';
  dispatchNo: string | null;
  vehicle: string | null;
  driver: string | null;
  receivedBy: string | null;
  items: ItemDto[];
};

const STATUS_LABEL = { PLANNED: 'Planned', DISPATCHED: 'Dispatched', DELIVERED: 'Delivered' } as const;

function toOrder(o: OrderDto) {
  return {
    orderId: o.orderId,
    orderNo: o.orderNo,
    customerId: '',
    customerName: o.customerName ?? '',
    deliveryAddress: o.address ?? '',
    customerMobile: o.mobile ?? '',
    deliveryDate: o.deliveryDate ?? new Date().toLocaleDateString('en-CA'),
    status: STATUS_LABEL[o.status],
    dispatchNo: o.dispatchNo ?? '',
    vehicle: o.vehicle ?? '',
    driver: o.driver ?? '',
    receivedBy: o.receivedBy ?? '',
    items: o.items.map((i) => ({
      id: String(i.lineId),
      species: i.species ?? '-',
      grade: i.grade ?? '-',
      size: i.size ?? '-',
      lotRef: '',
      orderQty: Number(i.orderM3),
      reservedQty: Number(i.reservedM3),
      dispatchQty: Number(i.dispatchM3),
      unitPrice: Number(i.unitPrice ?? 0),
      discountPercent: Number(i.discountPct ?? 0),
    })),
  };
}

export type DeskOrder = ReturnType<typeof toOrder>;

export async function loadDesk(): Promise<{ orders: DeskOrder[]; vehicles: string[] }> {
  const desk = await api.get<{ orders: OrderDto[]; vehicles: string[] }>(DESK);
  return { orders: desk.orders.map(toOrder), vehicles: desk.vehicles };
}

export async function saveDelivery(input: {
  orderId: number;
  deliveryDate: string;
  status: string;
  vehicle: string;
  driver: string;
  receivedBy: string;
  items: { id: string; dispatchQty: number }[];
}): Promise<DeskOrder> {
  return toOrder(
    await api.put<OrderDto>(DESK, {
      orderId: input.orderId,
      deliveryDate: input.deliveryDate || null,
      status: input.status.toUpperCase(),
      vehicle: input.vehicle,
      driver: input.driver,
      receivedBy: input.receivedBy,
      lines: input.items.map((i) => ({ lineId: Number(i.id), quantityM3: i.dispatchQty })),
    }),
  );
}
