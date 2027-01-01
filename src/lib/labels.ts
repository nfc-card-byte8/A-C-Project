import type { BadgeTone } from "@/components/ui/badge";

/** Textos y colores de los estados que ve el cliente y el equipo. */
export const ORDER_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  pending_payment: { label: "Pendiente de pago", tone: "warning" },
  paid: { label: "Pagado", tone: "info" },
  preparing: { label: "En preparación", tone: "info" },
  shipped: { label: "Enviado", tone: "brand" },
  delivered: { label: "Entregado", tone: "success" },
  cancelled: { label: "Cancelado", tone: "neutral" },
  refunded: { label: "Reembolsado", tone: "neutral" },
};

export const TICKET_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  open: { label: "Abierto", tone: "warning" },
  waiting_support: { label: "En curso", tone: "info" },
  waiting_customer: { label: "Esperando al cliente", tone: "brand" },
  resolved: { label: "Resuelto", tone: "success" },
  closed: { label: "Cerrado", tone: "neutral" },
};

export const TICKET_PRIORITY: Record<string, { label: string; tone: BadgeTone }> = {
  low: { label: "Baja", tone: "neutral" },
  normal: { label: "Normal", tone: "info" },
  high: { label: "Alta", tone: "warning" },
  urgent: { label: "Urgente", tone: "danger" },
};

export const TICKET_CATEGORY: Record<string, string> = {
  order: "Un pedido",
  payment: "Pagos",
  shipping: "Envío y entrega",
  product: "Un producto",
  return: "Devoluciones",
  account: "Mi cuenta",
  other: "Otro tema",
};

export const BILLING_DOCUMENT: Record<string, string> = { cedula: "Cédula", ruc: "RUC", pasaporte: "Pasaporte", consumidor_final: "Consumidor final" };

export const PAYMENT_METHOD: Record<string, string> = {
  whatsapp: "Coordinado por WhatsApp",
  payphone: "Tarjeta de crédito o débito (Payphone)",
  transfer: "Transferencia bancaria",
  bank_transfer: "Transferencia bancaria",
  cash_on_delivery: "Pago contra entrega",
};

export const PAYMENT_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  unpaid: { label: "Sin pagar", tone: "warning" },
  paid: { label: "Pagado", tone: "success" },
  partially_refunded: { label: "Reembolso parcial", tone: "info" },
  refunded: { label: "Reembolsado", tone: "neutral" },
  failed: { label: "Pago fallido", tone: "danger" },
};

export const ROLE: Record<string, string> = {
  customer: "Cliente",
  admin: "Administrador",
  support: "Soporte",
};

export function statusInfo(map: Record<string, { label: string; tone: BadgeTone }>, key: string) {
  return map[key] ?? { label: key, tone: "neutral" as const };
}
