/** Formas de pago disponibles en Ecuador y sus reglas. Los valores coinciden con el enum payment_provider. */

export const PAYMENT_METHODS = ["whatsapp", "payphone", "bank_transfer", "cash_on_delivery"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * Formas de pago que ofrece hoy la tienda. El pago se coordina por WhatsApp con administración; las demás
 * siguen implementadas (y en pedidos antiguos): para volver a ofrecer una, añádela aquí.
 */
export const ACTIVE_PAYMENT_METHODS: readonly PaymentMethod[] = ["whatsapp"];

export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  whatsapp: "Coordinar el pago por WhatsApp",
  payphone: "Tarjeta de crédito o débito (Payphone)",
  bank_transfer: "Transferencia o depósito bancario",
  cash_on_delivery: "Pago contra entrega",
  kushki: "Tarjeta (Kushki)",
  datafast: "Tarjeta (Datafast)",
};

/** Tope para contra entrega: por encima el riesgo de rechazo en la puerta es alto. */
export const CASH_ON_DELIVERY_MAX_CENTS = 20000;

/** Plazo para pagar antes de cancelar el pedido y liberar el stock (null = sin plazo). */
export const PAYMENT_TIMEOUT_MINUTES: Record<PaymentMethod, number | null> = {
  whatsapp: 7 * 24 * 60,
  payphone: 60,
  bank_transfer: 48 * 60,
  cash_on_delivery: null,
};

/** Plazo de un pedido pendiente. Sin intento de cobro (total $0) se trata como WhatsApp. */
export function paymentTimeoutMinutes(method: PaymentMethod | null | undefined): number | null {
  return PAYMENT_TIMEOUT_MINUTES[method ?? "whatsapp"] ?? null;
}

export function availablePaymentMethods(
  input: { totalCents: number; payphoneEnabled: boolean },
  active: readonly PaymentMethod[] = ACTIVE_PAYMENT_METHODS,
): PaymentMethod[] {
  return active.filter((method) => {
    if (method === "payphone") return input.payphoneEnabled && input.totalCents > 0;
    if (method === "cash_on_delivery") return input.totalCents <= CASH_ON_DELIVERY_MAX_CENTS;
    return true;
  });
}

/** Estado inicial del pedido según la forma de pago. */
export function initialOrderStatus(method: PaymentMethod): "pending_payment" | "preparing" {
  return method === "cash_on_delivery" ? "preparing" : "pending_payment";
}
