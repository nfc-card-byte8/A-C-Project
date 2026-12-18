/** Reglas de los tickets de soporte, sin dependencias. */

export const TICKET_STATUSES = ["open", "waiting_customer", "waiting_support", "resolved", "closed"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const TICKET_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_CATEGORIES = ["order", "payment", "shipping", "return", "product", "account", "other"] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const TICKET_STATUS_LABEL: Record<TicketStatus, string> = {
  open: "Abierto",
  waiting_customer: "Esperando tu respuesta",
  waiting_support: "En revisión por soporte",
  resolved: "Resuelto",
  closed: "Cerrado",
};

export const TICKET_CATEGORY_LABEL: Record<TicketCategory, string> = {
  order: "Mi pedido",
  payment: "Pagos",
  shipping: "Envío",
  return: "Devolución o cambio",
  product: "Consulta de producto",
  account: "Mi cuenta",
  other: "Otro",
};

/** Prioridad inicial: pagos y pedidos ya pagados pesan más. */
export function initialPriority(category: TicketCategory): TicketPriority {
  return category === "payment" || category === "return" ? "high" : "normal";
}

/**
 * Estado del ticket tras un mensaje nuevo.
 * - Responde el cliente: queda pendiente de soporte (también reabre uno resuelto).
 * - Responde soporte con mensaje visible: queda pendiente del cliente.
 * - Nota interna: no cambia el estado.
 * Un ticket cerrado no admite mensajes.
 */
export function statusAfterMessage(
  current: TicketStatus,
  author: "customer" | "staff",
  internal = false,
): TicketStatus {
  if (current === "closed") throw new Error("El ticket está cerrado.");
  if (internal) return current;
  return author === "customer" ? "waiting_support" : "waiting_customer";
}

export function isActive(status: TicketStatus): boolean {
  return status !== "resolved" && status !== "closed";
}
