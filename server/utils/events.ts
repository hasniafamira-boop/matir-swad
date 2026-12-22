import { EventEmitter } from 'events';
import type { DeliveryChargeStatus, OrderRecord, OrderStatus, PaymentStatus } from '../types.ts';

export interface OrderRealtimePayload {
  orderId: string;
  orderNumber: string;
  deliveryChargeStatus: DeliveryChargeStatus;
  deliveryChargeApprovedAt?: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  updatedAt: string;
}

const orderEvents = new EventEmitter();
orderEvents.setMaxListeners(200);

export function emitOrderUpdate(order: OrderRecord): void {
  const payload: OrderRealtimePayload = {
    orderId: order.id,
    orderNumber: order.orderNumber.toUpperCase(),
    deliveryChargeStatus: order.deliveryChargeStatus || 'Not Required',
    deliveryChargeApprovedAt: order.deliveryChargeApprovedAt,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    updatedAt: order.updatedAt,
  };
  orderEvents.emit(`order:${order.id}`, payload);
  orderEvents.emit(`order:${order.orderNumber.toUpperCase()}`, payload);
}

export function subscribeOrderUpdate(
  orderIdOrNumber: string,
  handler: (payload: OrderRealtimePayload) => void
): () => void {
  const keyRaw = `order:${orderIdOrNumber}`;
  const keyUpper = `order:${orderIdOrNumber.toUpperCase()}`;
  orderEvents.on(keyRaw, handler);
  if (keyUpper !== keyRaw) {
    orderEvents.on(keyUpper, handler);
  }
  return () => {
    orderEvents.off(keyRaw, handler);
    if (keyUpper !== keyRaw) {
      orderEvents.off(keyUpper, handler);
    }
  };
}
