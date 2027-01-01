/**
 * Máquina de estados del pedido. Cualquier cambio de estado (cliente, admin, pasarela)
 * pasa por canTransition para que no haya saltos imposibles (p. ej. de "entregado" a "pagado").
 */

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Pendiente de pago",
  paid: "Pagado",
  preparing: "En preparación",
  shipped: "Enviado",
  delivered: "Entregado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
};

const TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  // "preparing" directo desde pendiente: contra entrega, el pago llega al entregar.
  pending_payment: ["paid", "preparing", "cancelled"],
  paid: ["preparing", "cancelled", "refunded"],
  preparing: ["shipped", "cancelled", "refunded"],
  shipped: ["delivered", "refunded"],
  delivered: ["refunded"],
  cancelled: [],
  refunded: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function nextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return TRANSITIONS[from];
}

/** El cliente solo puede cancelar mientras el pedido no ha salido del almacén. */
export function customerCanCancel(status: OrderStatus): boolean {
  return status === "pending_payment" || status === "paid";
}

/** Estados en los que el stock vuelve al inventario. */
export function releasesStock(to: OrderStatus): boolean {
  return to === "cancelled";
}
